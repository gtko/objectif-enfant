import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { boostedCost, canBuy, cooldownMs, daysLeft, lockedUntil } from "@objectif-enfant/core";
import type { AppEnv } from "./env";
import { requireChild } from "./auth-middleware";
import { all, first, newId, run, stmt } from "./platform/db";
import { notFound, readJson, str } from "./platform/input";
import { kidMissions } from "./platform/claims";
import { heroView } from "./platform/hero";
import { potView } from "./platform/pot";
import { streakProgress } from "./platform/streaks";
import { childEvents, childSummary, familyRewards, familyView, findChild, redemptionView } from "./platform/views";
import type { ChildRow, FamilyRow, RedemptionRow, RewardRow } from "./platform/rows";

async function me(db: D1Database, familyId: string, childId: string | null): Promise<ChildRow> {
  return (childId ? await findChild(db, familyId, childId) : null) ?? notFound("Enfant");
}

/** Espace de l'enfant (tablette) : lecture de ses points, achats, objectif d'épargne. */
export const kidRoutes = new Hono<AppEnv>()
  .use(requireChild)
  .get("/", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const child = await me(db, s.familyId, s.childId);
    const family = await first<FamilyRow>(db, "SELECT * FROM families WHERE id = ?", s.familyId);
    const redemptions = await all<RedemptionRow>(db, "SELECT * FROM redemptions WHERE child_id = ? ORDER BY created_at DESC LIMIT 30", child.id);
    return c.json({
      family: family ? familyView(family) : null,
      child: await childSummary(db, child),
      events: await childEvents(db, child.id, 60),
      rewards: await familyRewards(db, s.familyId, true),
      redemptions: redemptions.map(redemptionView),
      streak: family ? await streakProgress(db, family, child.id, c.get("now")) : null,
      missions: await kidMissions(db, s.familyId, child.id),
      pot: await potView(db, s.familyId),
      hero: await heroView(db, child.id, c.get("now")),
    });
  })
  .post("/buy/:rewardId", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const child = await me(db, s.familyId, s.childId);
    const reward = await first<RewardRow>(db, "SELECT * FROM rewards WHERE id = ? AND family_id = ? AND active = 1", c.req.param("rewardId"), s.familyId);
    if (!reward) notFound("Récompense");
    // Avec un coup de pouce des parents, l'enfant ne paie que sa part.
    const price = boostedCost(reward.cost_points, reward.boost_percent);
    const gift = reward.cost_points - price;
    if (!canBuy(child.wallet, price)) throw new HTTPException(409, { message: "Pas encore assez de points dans ta cagnotte" });
    const now = c.get("now");
    // Récompense limitée (« 1 fois par semaine ») : le dernier achat non annulé de cet enfant la bloque un moment.
    const last = await first<{ at: number | null }>(db, "SELECT MAX(created_at) AS at FROM redemptions WHERE child_id = ? AND reward_id = ? AND status <> 'cancelled'", child.id, reward.id);
    const until = lockedUntil(last?.at ?? null, reward.cooldown_days, now);
    if (until !== null) {
      const days = daysLeft(until, now);
      throw new HTTPException(409, { message: `Tu as déjà pris « ${reward.title} » : de nouveau disponible dans ${days} jour${days > 1 ? "s" : ""}` });
    }
    // Un seul lot : la base revérifie la cagnotte et la limite au moment du débit, et chaque écriture suit la précédente.
    const written = await db.batch([
      stmt(db, `UPDATE children SET wallet = wallet - ? WHERE id = ? AND wallet >= ?
        AND NOT EXISTS (SELECT 1 FROM redemptions WHERE child_id = ? AND reward_id = ? AND status <> 'cancelled' AND created_at > ?)`,
        price, child.id, price, child.id, reward.id, now - cooldownMs(reward.cooldown_days)),
      stmt(db, "INSERT INTO redemptions (id, family_id, child_id, reward_id, title, emoji, cost_points, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() = 1",
        newId(), s.familyId, child.id, reward.id, reward.title, reward.emoji, price, now),
      stmt(db, "INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, note, created_at) SELECT ?, ?, ?, 'purchase', ?, ?, ?, ?, ? WHERE changes() = 1",
        newId(), s.familyId, child.id, `Achat : ${reward.title}`, reward.emoji, -price, gift > 0 ? `Coup de pouce des parents : ${gift} pts offerts` : null, now),
      stmt(db, "UPDATE children SET target_reward_id = NULL WHERE id = ? AND target_reward_id = ? AND changes() = 1", child.id, reward.id),
    ]);
    if (written[0]?.meta.changes !== 1) throw new HTTPException(409, { message: "Cet achat n'est plus possible : regarde ta cagnotte" });
    return c.json({ child: await childSummary(db, await me(db, s.familyId, child.id)) }, 201);
  })
  .post("/target", async (c) => {
    const s = c.get("session");
    const body = await readJson(c.req.raw);
    const rewardId = str(body, "rewardId", { max: 64, optional: true });
    if (rewardId && !(await first(c.env.DB, "SELECT id FROM rewards WHERE id = ? AND family_id = ?", rewardId, s.familyId))) notFound("Récompense");
    await run(c.env.DB, "UPDATE children SET target_reward_id = ? WHERE id = ?", rewardId, s.childId);
    return c.json({ ok: true });
  });
