import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { boostedCost, canBuy } from "@objectif-enfant/core";
import type { AppEnv } from "./env";
import { requireChild } from "./auth-middleware";
import { all, first, newId, run } from "./platform/db";
import { notFound, readJson, str } from "./platform/input";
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
    // Débit atomique : la condition wallet >= prix est revérifiée par la base.
    const debited = await run(db, "UPDATE children SET wallet = wallet - ? WHERE id = ? AND wallet >= ?", price, child.id, price);
    if (debited === 0) throw new HTTPException(409, { message: "Pas encore assez de points dans ta cagnotte" });
    const id = newId();
    await db.batch([
      db.prepare("INSERT INTO redemptions (id, family_id, child_id, reward_id, title, emoji, cost_points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, s.familyId, child.id, reward.id, reward.title, reward.emoji, price, now),
      db.prepare("INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, note, created_at) VALUES (?, ?, ?, 'purchase', ?, ?, ?, ?, ?)")
        .bind(newId(), s.familyId, child.id, `Achat : ${reward.title}`, reward.emoji, -price, gift > 0 ? `Coup de pouce des parents : ${gift} pts offerts` : null, now),
      db.prepare("UPDATE children SET target_reward_id = NULL WHERE id = ? AND target_reward_id = ?").bind(child.id, reward.id),
    ]);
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
