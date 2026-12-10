/**
 * @spec Cagnotte — conformité de la clôture du vendredi (spec/cagnotte/Cagnotte.tla) sur le vrai Worker et D1 :
 * SettledAtMostOnce : relancer la clôture (cron qui repasse, deux exécutions simultanées) ne crédite qu'une fois ;
 * Conservation / WeeklyCap : la cagnotte reçoit exactement le score de la semaine, jamais plus que le plafond.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { settleDue } from "../../src/platform/weeks";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

const FAR_FUTURE = Date.UTC(2100, 0, 1);

describe("clôture du vendredi", () => {
  it("crédite le score de la semaine une seule fois, même relancée", async () => {
    const { parent, childId } = await familyWithChild(h, "Una");
    await h.call(`/children/${childId}/events`, { token: parent, body: { kind: "penalty", points: 3, label: "Retard" } });
    await settleDue(h.env.DB, FAR_FUTURE);
    await settleDue(h.env.DB, FAR_FUTURE + 1);
    const child = await h.env.DB.prepare("SELECT wallet FROM children WHERE id = ?").bind(childId).first<{ wallet: number }>();
    const settledWeeks = await h.env.DB.prepare("SELECT COUNT(*) AS n FROM weeks WHERE child_id = ? AND status = 'settled'").bind(childId).first<{ n: number }>();
    expect(settledWeeks?.n).toBeGreaterThanOrEqual(1);
    expect(child?.wallet).toBe(47 + 50 * ((settledWeeks?.n ?? 1) - 1));
  });

  it("deux clôtures simultanées ne créditent pas deux fois la même semaine", async () => {
    const { childId } = await familyWithChild(h, "Duo");
    const now = Date.UTC(2099, 0, 1);
    await Promise.all([settleDue(h.env.DB, now), settleDue(h.env.DB, now)]);
    const weeks = await h.env.DB.prepare("SELECT status, settled_points FROM weeks WHERE child_id = ? ORDER BY start_at").bind(childId).all<{ status: string; settled_points: number | null }>();
    const credited = weeks.results.reduce((sum, w) => sum + (w.settled_points ?? 0), 0);
    const child = await h.env.DB.prepare("SELECT wallet FROM children WHERE id = ?").bind(childId).first<{ wallet: number }>();
    expect(child?.wallet).toBe(credited);
    expect(weeks.results.filter((w) => w.status === "open")).toHaveLength(1);
  });
});
