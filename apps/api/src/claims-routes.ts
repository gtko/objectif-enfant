import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireChild, requireParent } from "./auth-middleware";
import { first, newId, run } from "./platform/db";
import { approvable, approveClaim, claimView, kidMissions, pendingClaims, type ClaimRow, type ClaimWeek } from "./platform/claims";
import { notFound, readJson, reqStr } from "./platform/input";
import { childSummary, findChild } from "./platform/views";
import { ensureOpenWeek, loadFamily } from "./platform/weeks";
import type { BehaviorRow } from "./platform/rows";

/** Tablette : l'enfant coche une mission qu'il a faite (elle attend un parent) ou la décoche tant qu'elle n'est pas traitée. */
export const kidClaimRoutes = new Hono<AppEnv>()
  .use(requireChild)
  .post("/", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const child = (s.childId ? await findChild(db, s.familyId, s.childId) : null) ?? notFound("Enfant");
    const behaviorId = reqStr(await readJson(c.req.raw), "behaviorId", 64);
    const mission = await first<BehaviorRow>(db, "SELECT * FROM behaviors WHERE id = ? AND family_id = ? AND kind = 'bonus' AND active = 1", behaviorId, s.familyId);
    if (!mission) notFound("Mission");
    const week = await ensureOpenWeek(db, await loadFamily(db, s.familyId), child.id, c.get("now"));
    if (week.max_points === 0) throw new HTTPException(409, { message: "Ta période est en pause : pas de mission à cocher pour l'instant" });
    const added = await run(db, "INSERT OR IGNORE INTO claims (id, family_id, child_id, week_id, behavior_id, title, emoji, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      newId(), s.familyId, child.id, week.id, mission.id, mission.title, mission.emoji, mission.points, c.get("now"));
    if (added === 0) throw new HTTPException(409, { message: "Tu as déjà coché cette mission" });
    return c.json({ missions: await kidMissions(db, s.familyId, child.id) }, 201);
  })
  .delete("/:id", async (c) => {
    const s = c.get("session");
    const removed = await run(c.env.DB, "DELETE FROM claims WHERE id = ? AND child_id = ? AND status = 'pending'", c.req.param("id"), s.childId);
    if (removed === 0) throw new HTTPException(409, { message: "Cette mission est déjà traitée" });
    return c.json({ missions: await kidMissions(c.env.DB, s.familyId, s.childId ?? "") });
  });

async function pendingClaim(db: D1Database, familyId: string, id: string): Promise<ClaimRow> {
  const claim = await first<ClaimRow>(db, "SELECT * FROM claims WHERE id = ? AND family_id = ?", id, familyId);
  if (!claim) notFound("Mission");
  if (claim.status !== "pending") throw new HTTPException(409, { message: "Cette mission est déjà traitée" });
  return claim;
}

/** Parent : le rituel du soir, valider ou refuser ce que l'enfant a coché. */
export const claimRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => c.json({ claims: await pendingClaims(c.env.DB, c.get("session").familyId, c.get("now")) }))
  /** Valider : pendant la période, la mission compte dans le score du jour ; après le bilan, ses points vont droit dans la cagnotte. */
  .post("/:id/approve", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const now = c.get("now");
    const claim = await pendingClaim(db, s.familyId, c.req.param("id"));
    const week = await first<ClaimWeek>(db, "SELECT * FROM weeks WHERE id = ?", claim.week_id);
    if (!week || !approvable(week, now)) throw new HTTPException(409, { message: "Cette période est terminée depuis trop longtemps" });
    const delta = await approveClaim(db, { claim, week, parentId: s.parentId ?? null, now });
    if (delta === null) throw new HTTPException(409, { message: "Cette mission est déjà traitée" });
    const late = week.status !== "open";
    const child = await findChild(db, s.familyId, claim.child_id);
    return c.json({ claim: claimView({ ...claim, status: "approved" }, late), delta, late, child: child ? await childSummary(db, child) : null });
  })
  .post("/:id/refuse", async (c) => {
    const s = c.get("session");
    const claim = await pendingClaim(c.env.DB, s.familyId, c.req.param("id"));
    const changed = await run(c.env.DB, "UPDATE claims SET status = 'refused', resolved_at = ?, resolved_by = ? WHERE id = ? AND status = 'pending'", c.get("now"), s.parentId, claim.id);
    if (changed === 0) throw new HTTPException(409, { message: "Cette mission est déjà traitée" });
    return c.json({ claim: claimView({ ...claim, status: "refused" }, false) });
  });
