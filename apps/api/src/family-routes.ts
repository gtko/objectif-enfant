import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Session } from "./env";
import { requireParent } from "./auth-middleware";
import { all, first, newId, run, stmt } from "./platform/db";
import { newCredentials } from "./platform/crypto";
import { int, notFound, readJson, reqStr, str } from "./platform/input";
import { familyView } from "./platform/views";
import { settleDue } from "./platform/weeks";
import type { FamilyRow } from "./platform/rows";

function validTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Identifiant d'un autre parent de la même famille ; on ne se retire pas et on ne se réinitialise pas soi-même par ici. */
async function otherParent(db: D1Database, session: Session, id: string): Promise<string> {
  if (id === session.parentId) throw new HTTPException(400, { message: "Pour ton propre compte, utilise « Changer mon mot de passe »" });
  const row = await first<{ id: string }>(db, "SELECT id FROM parents WHERE id = ? AND family_id = ?", id, session.familyId);
  return row ? row.id : notFound("Parent");
}

export const familyRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => {
    const s = c.get("session");
    const family = await first<FamilyRow>(c.env.DB, "SELECT * FROM families WHERE id = ?", s.familyId);
    const parents = await all<{ id: string; name: string; email: string }>(c.env.DB, "SELECT id, name, email FROM parents WHERE family_id = ?", s.familyId);
    return c.json({ family: family ? familyView(family) : null, parents });
  })
  .patch("/", async (c) => {
    const s = c.get("session");
    const body = await readJson(c.req.raw);
    const name = str(body, "name", { max: 60, optional: true });
    const timezone = str(body, "timezone", { max: 60, optional: true });
    if (timezone && !validTimezone(timezone)) throw new HTTPException(400, { message: "Fuseau horaire inconnu" });
    const weekly = int(body, "weeklyPoints", { min: 1, max: 1000 }, true);
    const cpp = int(body, "centsPerPoint", { min: 1, max: 10_000 }, true);
    const dow = int(body, "settleDow", { min: 0, max: 6 }, true);
    const hour = int(body, "settleHour", { min: 0, max: 23 }, true);
    await run(
      c.env.DB,
      `UPDATE families SET name = COALESCE(?, name), timezone = COALESCE(?, timezone), weekly_points = COALESCE(?, weekly_points),
       cents_per_point = COALESCE(?, cents_per_point), settle_dow = COALESCE(?, settle_dow), settle_hour = COALESCE(?, settle_hour) WHERE id = ?`,
      name, timezone, weekly, cpp, dow, hour, s.familyId,
    );
    const family = await first<FamilyRow>(c.env.DB, "SELECT * FROM families WHERE id = ?", s.familyId);
    return c.json({ family: family ? familyView(family) : null });
  })
  /** Ajoute un second parent (même famille, ses propres identifiants). */
  .post("/parents", async (c) => {
    const s = c.get("session");
    const body = await readJson(c.req.raw);
    const email = reqStr(body, "email", 200).toLowerCase();
    const password = reqStr(body, "password", 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HTTPException(400, { message: "Adresse e-mail invalide" });
    if (password.length < 8) throw new HTTPException(400, { message: "Mot de passe : 8 caractères minimum" });
    if (await first(c.env.DB, "SELECT id FROM parents WHERE email = ?", email)) throw new HTTPException(409, { message: "Un compte existe déjà avec cet e-mail" });
    const { hash, salt } = await newCredentials(password);
    const id = newId();
    await run(c.env.DB, "INSERT INTO parents (id, family_id, email, name, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      id, s.familyId, email, reqStr(body, "name", 60), hash, salt, c.get("now"));
    return c.json({ parent: { id, email } }, 201);
  })
  /** Un parent donne un nouveau mot de passe provisoire à l'autre parent (oubli) ; les appareils de celui-ci sont déconnectés. */
  .post("/parents/:id/password", async (c) => {
    const other = await otherParent(c.env.DB, c.get("session"), c.req.param("id"));
    const password = reqStr(await readJson(c.req.raw), "password", 200);
    if (password.length < 8) throw new HTTPException(400, { message: "Mot de passe : 8 caractères minimum" });
    const { hash, salt } = await newCredentials(password);
    const db = c.env.DB;
    await db.batch([
      stmt(db, "UPDATE parents SET password_hash = ?, salt = ? WHERE id = ?", hash, salt, other),
      stmt(db, "DELETE FROM sessions WHERE parent_id = ?", other),
    ]);
    return c.json({ ok: true });
  })
  /** Retire l'autre parent de la famille : son accès et ses sessions disparaissent, les enfants et les points restent. */
  .delete("/parents/:id", async (c) => {
    const other = await otherParent(c.env.DB, c.get("session"), c.req.param("id"));
    const db = c.env.DB;
    await db.batch([
      stmt(db, "DELETE FROM sessions WHERE parent_id = ?", other),
      stmt(db, "DELETE FROM parents WHERE id = ?", other),
    ]);
    return c.json({ ok: true });
  })
  /** Clôture immédiate de la semaine pour toute la famille (bouton « faire le bilan maintenant »). */
  .post("/settle-now", async (c) => {
    const s = c.get("session");
    const settled = await settleDue(c.env.DB, c.get("now"), { familyId: s.familyId, force: true });
    return c.json({ settled });
  });
