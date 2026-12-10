/**
 * Enfant qui n'est pas là tous les jours (garde alternée) sur le vrai Worker : ses journées commencent en pause,
 * sans point à gagner, et ne rapportent des points que si un parent les débloque.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { settleDue } from "../../src/platform/weeks";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const DAILY = { periodPoints: 10, settleDays: [0, 1, 2, 3, 4, 5, 6], settleHour: 20 };

/** Exécute `fn` comme si l'horloge du Worker indiquait `iso`. */
async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => Date.parse(iso);
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

const wallet = async (childId: string) => (await h.env.DB.prepare("SELECT wallet FROM children WHERE id = ?").bind(childId).first<{ wallet: number }>())?.wallet;
/** Passage du cron à `iso` : résultats de cet enfant seulement (les autres familles du harnais sont ignorées). */
const cron = async (childId: string, iso: string) => (await settleDue(h.env.DB, Date.parse(iso))).filter((r) => r.childId === childId);

/** Famille au rythme quotidien, créée le lundi 7 décembre 2026 à 11 h (Paris) : la semaine en cours verse 50 points. */
async function dailyFamily(name: string): Promise<{ parent: string; childId: string }> {
  return at("2026-12-07T10:00:00Z", async () => {
    const f = await familyWithChild(h, name);
    await h.call("/family", { token: f.parent, method: "PATCH", body: DAILY });
    return f;
  });
}

describe("enfant qui n'est pas là tous les jours", () => {
  it("par défaut, un enfant gagne ses points tous les jours", async () => {
    const { parent, childId } = await dailyFamily("Toujours");
    const { json } = await h.call(`/children/${childId}`, { token: parent });
    expect(json.child).toMatchObject({ onDemand: false, week: { paused: false, score: 10, max: 10 } });
    expect(await cron(childId, "2026-12-07T19:05:00Z")).toEqual([{ childId, earned: 10, max: 10 }]);
    expect(await wallet(childId)).toBe(60);
  });

  it("sa journée est en pause tant qu'un parent ne la débloque pas : pas de points, pas de bilan", async () => {
    const { parent, childId } = await dailyFamily("Alternée");
    const patch = await at("2026-12-07T10:05:00Z", () => h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: true } }));
    // la journée en cours passe tout de suite en pause
    expect(patch.json.child).toMatchObject({ onDemand: true, week: { paused: true, score: 0, max: 0 } });
    const tap = await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 1, label: "Retard" } });
    expect(tap.status).toBe(409);
    expect(tap.json.error).toBe("La période de Alternée est en pause : débloque-la d'abord");

    // lundi soir : rien n'est versé, rien n'est écrit dans le journal, et mardi commence en pause
    expect(await cron(childId, "2026-12-07T19:05:00Z")).toEqual([]);
    expect(await wallet(childId)).toBe(50);
    let view = (await h.call(`/children/${childId}`, { token: parent })).json;
    expect(view.child.week).toMatchObject({ paused: true, max: 0 });
    expect(view.events.filter((e: any) => e.kind === "settlement")).toHaveLength(1);

    // mardi, elle est là : le parent débloque la journée, une règle oubliée retire 2 points, le soir 8 points sont versés
    const unlocked = await at("2026-12-08T08:00:00Z", () => h.call(`/children/${childId}/presence`, { token: parent, body: { present: true } }));
    expect(unlocked.json.child.week).toMatchObject({ paused: false, score: 10, max: 10 });
    await at("2026-12-08T09:00:00Z", () => h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 2, label: "Retard" } }));
    expect(await cron(childId, "2026-12-08T19:05:00Z")).toEqual([{ childId, earned: 8, max: 10 }]);
    expect(await wallet(childId)).toBe(58);

    // mercredi repart en pause ; débloquée puis remise en pause par erreur, la journée ne rapporte rien
    view = (await h.call(`/children/${childId}`, { token: parent })).json;
    expect(view.child.week).toMatchObject({ paused: true, max: 0 });
    expect(view.events[0]).toMatchObject({ kind: "settlement", label: "Bilan de la journée : 8/10", delta: 8 });
    await h.call(`/children/${childId}/presence`, { token: parent, body: { present: true } });
    const paused = await h.call(`/children/${childId}/presence`, { token: parent, body: { present: false } });
    expect(paused.json.child.week).toMatchObject({ paused: true, score: 0 });
    expect(await cron(childId, "2026-12-09T19:05:00Z")).toEqual([]);
    expect(await wallet(childId)).toBe(58);
  });

  it("valider la journée avant l'heure ne verse rien à l'enfant en pause", async () => {
    const { parent, childId } = await dailyFamily("Présent");
    const away = (await h.call("/children", { token: parent, body: { name: "Absente", emoji: "🐯" } })).json.child.id as string;
    await h.call(`/children/${away}`, { token: parent, method: "PATCH", body: { onDemand: true } });
    const settled = await at("2026-12-07T16:00:00Z", () => h.call("/family/settle-now", { token: parent, body: {} }));
    expect(settled.json).toMatchObject({ settled: 1, results: [{ childId, earned: 10, max: 10 }] });
    expect(await wallet(away)).toBe(0);
    expect((await h.call(`/children/${away}`, { token: parent })).json.events).toEqual([]);
  });

  it("revenir à « tous les jours » débloque la journée en cours et les suivantes", async () => {
    const { parent, childId } = await dailyFamily("Retour");
    await h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: true } });
    // un autre réglage de la fiche ne touche pas à la pause
    const renamed = await h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { name: "Retour bis" } });
    expect(renamed.json.child).toMatchObject({ name: "Retour bis", onDemand: true, week: { paused: true } });
    const back = await h.call(`/children/${childId}`, { token: parent, method: "PATCH", body: { onDemand: false } });
    expect(back.json.child).toMatchObject({ onDemand: false, week: { paused: false, score: 10, max: 10 } });
    expect(await cron(childId, "2026-12-07T19:05:00Z")).toEqual([{ childId, earned: 10, max: 10 }]);
    expect((await h.call(`/children/${childId}`, { token: parent })).json.child.week).toMatchObject({ paused: false, max: 10 });
  });

  it("refuse une valeur illisible, l'enfant d'une autre famille et la tablette", async () => {
    const { parent, childId } = await dailyFamily("Strict");
    const stranger = await familyWithChild(h, "Ailleurs");
    expect((await h.call(`/children/${childId}/presence`, { token: parent, body: { present: "oui" } })).status).toBe(400);
    expect((await h.call(`/children/${childId}/presence`, { token: stranger.parent, body: { present: false } })).status).toBe(404);
    expect((await h.call(`/children/${childId}/presence`, { body: { present: false } })).status).toBe(401);
    expect((await h.call(`/children/${childId}`, { token: parent })).json.child.week.paused).toBe(false);
  });
});
