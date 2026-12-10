import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { MAX_BOOST, MAX_COOLDOWN_DAYS } from "@objectif-enfant/core";
import type { AppEnv } from "./env";
import { requireAny, requireParent } from "./auth-middleware";
import { all, first, newId, run } from "./platform/db";
import { int, notFound, readJson, reqStr, str } from "./platform/input";
import { familyRewards, redemptionView, rewardView } from "./platform/views";
import type { RedemptionRow, RewardRow } from "./platform/rows";

export const rewardRoutes = new Hono<AppEnv>()
  .get("/", requireAny, async (c) => {
    const s = c.get("session");
    return c.json({ rewards: await familyRewards(c.env.DB, s.familyId, s.kind === "child") });
  })
  .post("/", requireParent, async (c) => {
    const body = await readJson(c.req.raw);
    const id = newId();
    await run(c.env.DB, "INSERT INTO rewards (id, family_id, title, description, emoji, image_key, cost_points, real_cents, sort, created_at, boost_percent, cooldown_days) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id, c.get("session").familyId, reqStr(body, "title", 80), str(body, "description", { max: 300, optional: true }),
      str(body, "emoji", { max: 16, optional: true }) ?? "🎁", str(body, "imageKey", { max: 120, optional: true }),
      int(body, "costPoints", { min: 1, max: 100_000 }), int(body, "realCents", { min: 0, max: 10_000_000 }, true),
      int(body, "sort", { min: 0, max: 1000 }, true) ?? 100, c.get("now"), int(body, "boostPercent", { min: 0, max: MAX_BOOST }, true) ?? 0,
      int(body, "cooldownDays", { min: 0, max: MAX_COOLDOWN_DAYS }, true) ?? 0);
    const row = await first<RewardRow>(c.env.DB, "SELECT * FROM rewards WHERE id = ?", id);
    return c.json({ reward: row ? rewardView(row) : null }, 201);
  })
  .patch("/:id", requireParent, async (c) => {
    const id = c.req.param("id");
    const body = await readJson(c.req.raw);
    const active = body.active === undefined ? null : body.active ? 1 : 0;
    const realCents = body.realCents === null ? -1 : int(body, "realCents", { min: 0, max: 10_000_000 }, true);
    const changes = await run(c.env.DB,
      `UPDATE rewards SET title = COALESCE(?, title), description = COALESCE(?, description), emoji = COALESCE(?, emoji),
       image_key = COALESCE(?, image_key), cost_points = COALESCE(?, cost_points), boost_percent = COALESCE(?, boost_percent),
       cooldown_days = COALESCE(?, cooldown_days),
       real_cents = CASE WHEN ? = -1 THEN NULL ELSE COALESCE(?, real_cents) END, active = COALESCE(?, active), sort = COALESCE(?, sort)
       WHERE id = ? AND family_id = ?`,
      str(body, "title", { max: 80, optional: true }), str(body, "description", { max: 300, optional: true }), str(body, "emoji", { max: 16, optional: true }),
      str(body, "imageKey", { max: 120, optional: true }), int(body, "costPoints", { min: 1, max: 100_000 }, true),
      int(body, "boostPercent", { min: 0, max: MAX_BOOST }, true), int(body, "cooldownDays", { min: 0, max: MAX_COOLDOWN_DAYS }, true), realCents, realCents, active, int(body, "sort", { min: 0, max: 1000 }, true), id, c.get("session").familyId);
    if (changes === 0) notFound("Récompense");
    const row = await first<RewardRow>(c.env.DB, "SELECT * FROM rewards WHERE id = ?", id);
    return c.json({ reward: row ? rewardView(row) : null });
  })
  .delete("/:id", requireParent, async (c) => {
    const changes = await run(c.env.DB, "DELETE FROM rewards WHERE id = ? AND family_id = ?", c.req.param("id"), c.get("session").familyId);
    if (changes === 0) notFound("Récompense");
    return c.json({ ok: true });
  });

/** Achats des enfants, à remettre (ou annuler et rembourser) par les parents. */
export const redemptionRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => {
    const status = c.req.query("status");
    const rows = await all<RedemptionRow>(c.env.DB,
      `SELECT * FROM redemptions WHERE family_id = ? ${status ? "AND status = ?" : "AND ? IS NULL"} ORDER BY created_at DESC LIMIT 200`,
      c.get("session").familyId, status ?? null);
    return c.json({ redemptions: rows.map(redemptionView) });
  })
  .post("/:id/deliver", async (c) => {
    const changes = await run(c.env.DB, "UPDATE redemptions SET status = 'delivered', resolved_at = ? WHERE id = ? AND family_id = ? AND status = 'pending'",
      c.get("now"), c.req.param("id"), c.get("session").familyId);
    if (changes === 0) throw new HTTPException(409, { message: "Achat introuvable ou déjà traité" });
    return c.json({ ok: true });
  })
  .post("/:id/cancel", async (c) => {
    const s = c.get("session");
    const r = await first<RedemptionRow>(c.env.DB, "SELECT * FROM redemptions WHERE id = ? AND family_id = ? AND status = 'pending'", c.req.param("id"), s.familyId);
    if (!r) throw new HTTPException(409, { message: "Achat introuvable ou déjà traité" });
    const db = c.env.DB;
    await db.batch([
      db.prepare("UPDATE redemptions SET status = 'cancelled', resolved_at = ? WHERE id = ? AND status = 'pending'").bind(c.get("now"), r.id),
      // Remboursement une seule fois, même si deux annulations arrivent ensemble : chaque écriture suit la précédente.
      db.prepare("UPDATE children SET wallet = wallet + ? WHERE id = ? AND changes() = 1").bind(r.cost_points, r.child_id),
      db.prepare("INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_by, created_at) SELECT ?, ?, ?, 'refund', ?, '↩️', ?, ?, ? WHERE changes() = 1")
        .bind(newId(), s.familyId, r.child_id, `Remboursé : ${r.title}`, r.cost_points, s.parentId, c.get("now")),
    ]);
    return c.json({ ok: true });
  });
