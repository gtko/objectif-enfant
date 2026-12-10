/**
 * Limite d'achat sur le vrai Worker : une récompense « 1 fois par semaine » ne se reprend qu'une fois le délai passé,
 * la limite vaut pour chaque enfant séparément, et un achat annulé ne compte pas.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  const realNow = Date.now;
  Date.now = () => Date.parse(iso);
  try {
    return await fn();
  } finally {
    Date.now = realNow;
  }
}

async function pair(parent: string, childId: string): Promise<string> {
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  return (await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } })).json.token as string;
}

/** Une famille, un enfant avec 300 points, et une « Soirée film » à 40 points limitée à une fois par semaine. */
async function setup(name: string) {
  const { parent, childId } = await familyWithChild(h, name);
  await h.call(`/children/${childId}/adjust`, { token: parent, body: { delta: 300 } });
  const film = await h.call("/rewards", { token: parent, body: { title: "Soirée film", costPoints: 40, cooldownDays: 7 } });
  return { parent, childId, kid: await pair(parent, childId), filmId: film.json.reward.id as string };
}

const buy = (kid: string, id: string) => h.call(`/kid/buy/${id}`, { token: kid, body: {} });

describe("limite d'achat d'une récompense", () => {
  it("enregistre la limite, la modifie et refuse une valeur hors bornes", async () => {
    const { parent } = await familyWithChild(h, "Réglage");
    const made = await h.call("/rewards", { token: parent, body: { title: "Dessert au choix", costPoints: 10, cooldownDays: 1 } });
    expect(made.json.reward).toMatchObject({ cooldownDays: 1, boostPercent: 0 });
    const id = made.json.reward.id;
    expect((await h.call(`/rewards/${id}`, { token: parent, method: "PATCH", body: { cooldownDays: 30 } })).json.reward.cooldownDays).toBe(30);
    expect((await h.call(`/rewards/${id}`, { token: parent, method: "PATCH", body: { title: "Dessert" } })).json.reward.cooldownDays).toBe(30);
    expect((await h.call(`/rewards/${id}`, { token: parent, method: "PATCH", body: { cooldownDays: 0 } })).json.reward.cooldownDays).toBe(0);
    for (const cooldownDays of [-1, 91, 1.5]) {
      expect((await h.call(`/rewards/${id}`, { token: parent, method: "PATCH", body: { cooldownDays } })).status).toBe(400);
      expect((await h.call("/rewards", { token: parent, body: { title: "X", costPoints: 5, cooldownDays } })).status).toBe(400);
    }
    const plain = await h.call("/rewards", { token: parent, body: { title: "Sans limite", costPoints: 5 } });
    expect(plain.json.reward.cooldownDays).toBe(0);
    const listed = await h.call("/rewards", { token: parent });
    expect(listed.json.rewards.every((r: { cooldownDays: number }) => r.cooldownDays === 0)).toBe(true);
  });

  it("bloque un second achat pendant le délai, puis le rouvre", async () => {
    const { kid, filmId, childId } = await setup("Ciné");
    const first = await at("2026-12-07T18:00:00Z", () => buy(kid, filmId));
    expect(first.status).toBe(201);
    expect(first.json.child.wallet).toBe(260);

    const tooSoon = await at("2026-12-07T18:05:00Z", () => buy(kid, filmId));
    expect(tooSoon.status).toBe(409);
    expect(tooSoon.json.error).toBe("Tu as déjà pris « Soirée film » : de nouveau disponible dans 7 jours");
    const lastDay = await at("2026-12-14T17:59:00Z", () => buy(kid, filmId));
    expect(lastDay.json.error).toBe("Tu as déjà pris « Soirée film » : de nouveau disponible dans 1 jour");
    expect((await h.env.DB.prepare("SELECT wallet FROM children WHERE id = ?").bind(childId).first<{ wallet: number }>())?.wallet).toBe(260);

    const again = await at("2026-12-14T18:00:00Z", () => buy(kid, filmId));
    expect(again.status).toBe(201);
    expect(again.json.child.wallet).toBe(220);
    const home = await h.call("/kid", { token: kid });
    expect(home.json.rewards.find((r: { id: string }) => r.id === filmId)).toMatchObject({ cooldownDays: 7 });
    expect(home.json.redemptions.filter((r: { rewardId: string }) => r.rewardId === filmId)).toHaveLength(2);
    expect(home.json.events.filter((e: { kind: string }) => e.kind === "purchase")).toHaveLength(2);
  });

  it("ne bloque ni les autres récompenses ni les autres enfants, et un achat annulé ne compte pas", async () => {
    const { parent, kid, filmId } = await setup("Fratrie");
    const sister = await h.call("/children", { token: parent, body: { name: "Sœur" } });
    await h.call(`/children/${sister.json.child.id}/adjust`, { token: parent, body: { delta: 100 } });
    const sisterKid = await pair(parent, sister.json.child.id);
    const free = await h.call("/rewards", { token: parent, body: { title: "Bonbon", costPoints: 5 } });

    expect((await buy(kid, filmId)).status).toBe(201);
    expect((await buy(kid, filmId)).status).toBe(409);
    // une récompense sans limite se reprend tout de suite, et la sœur a droit à sa soirée film
    expect((await buy(kid, free.json.reward.id)).status).toBe(201);
    expect((await buy(kid, free.json.reward.id)).status).toBe(201);
    expect((await buy(sisterKid, filmId)).status).toBe(201);

    // le parent annule l'achat : la récompense redevient disponible
    const { json: pending } = await h.call("/redemptions?status=pending", { token: parent });
    const mine = pending.redemptions.find((r: { rewardId: string; childId: string }) => r.rewardId === filmId && r.childId !== sister.json.child.id);
    await h.call(`/redemptions/${mine.id}/cancel`, { token: parent, body: {} });
    const retry = await buy(kid, filmId);
    expect(retry.status).toBe(201);
    expect(retry.json.child.wallet).toBe(300 - 40 - 5 - 5);
  });

  it("deux achats lancés ensemble ne passent qu'une fois, et l'objectif reste si l'achat est refusé", async () => {
    const { kid, filmId, childId } = await setup("Pressé");
    await h.call("/kid/target", { token: kid, body: { rewardId: filmId } });
    const both = await Promise.all([buy(kid, filmId), buy(kid, filmId)]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    const home = await h.call("/kid", { token: kid });
    expect(home.json.child).toMatchObject({ wallet: 260, targetRewardId: null });
    expect(home.json.redemptions).toHaveLength(1);
    // l'enfant le reprend comme objectif : un achat refusé par la limite ne l'efface pas
    await h.call("/kid/target", { token: kid, body: { rewardId: filmId } });
    expect((await buy(kid, filmId)).status).toBe(409);
    const row = await h.env.DB.prepare("SELECT target_reward_id AS t, wallet FROM children WHERE id = ?").bind(childId).first<{ t: string | null; wallet: number }>();
    expect(row).toEqual({ t: filmId, wallet: 260 });
  });
});
