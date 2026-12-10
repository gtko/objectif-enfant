import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireAny, requireParent } from "./auth-middleware";
import { first, newId, run, stmt } from "./platform/db";
import { hashPassword, newCredentials, randomHex, safeEqual, sha256 } from "./platform/crypto";
import { readJson, reqStr, str } from "./platform/input";
import { seedStatements } from "./platform/seed";
import { childSummary, familyView } from "./platform/views";
import type { ChildRow, FamilyRow } from "./platform/rows";

interface ParentRow {
  id: string;
  family_id: string;
  email: string;
  name: string;
  password_hash: string;
  salt: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function openSession(db: D1Database, s: { familyId: string; parentId: string | null; childId: string | null; device: string | null }, now: number) {
  const token = randomHex(32);
  const kind = s.childId ? "child" : "parent";
  await run(db, "INSERT INTO sessions (token_hash, family_id, parent_id, child_id, kind, device_name, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    await sha256(token), s.familyId, s.parentId, s.childId, kind, s.device, now, now);
  return token;
}

export const authRoutes = new Hono<AppEnv>()
  .post("/signup", async (c) => {
    const body = await readJson(c.req.raw);
    const email = reqStr(body, "email", 200).toLowerCase();
    const password = reqStr(body, "password", 200);
    const name = reqStr(body, "name", 60);
    const familyName = str(body, "familyName", { max: 60, optional: true }) ?? `Famille de ${name}`;
    if (!EMAIL.test(email)) throw new HTTPException(400, { message: "Adresse e-mail invalide" });
    if (password.length < 8) throw new HTTPException(400, { message: "Mot de passe : 8 caractères minimum" });
    const exists = await first(c.env.DB, "SELECT id FROM parents WHERE email = ?", email);
    if (exists) throw new HTTPException(409, { message: "Un compte existe déjà avec cet e-mail" });
    const now = c.get("now");
    const familyId = newId();
    const parentId = newId();
    const salt = randomHex(16);
    const db = c.env.DB;
    await db.batch([
      stmt(db, "INSERT INTO families (id, name, created_at) VALUES (?, ?, ?)", familyId, familyName, now),
      stmt(db, "INSERT INTO parents (id, family_id, email, name, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        parentId, familyId, email, name, await hashPassword(password, salt), salt, now),
      ...seedStatements(db, familyId, 5, now),
    ]);
    const token = await openSession(db, { familyId, parentId, childId: null, device: null }, now);
    return c.json({ token, kind: "parent" }, 201);
  })
  .post("/login", async (c) => {
    const body = await readJson(c.req.raw);
    const email = reqStr(body, "email", 200).toLowerCase();
    const password = reqStr(body, "password", 200);
    const parent = await first<ParentRow>(c.env.DB, "SELECT * FROM parents WHERE email = ?", email);
    const ok = parent ? safeEqual(await hashPassword(password, parent.salt), parent.password_hash) : false;
    if (!parent || !ok) throw new HTTPException(401, { message: "E-mail ou mot de passe incorrect" });
    const token = await openSession(c.env.DB, { familyId: parent.family_id, parentId: parent.id, childId: null, device: null }, c.get("now"));
    return c.json({ token, kind: "parent" });
  })
  .post("/pair", async (c) => {
    const body = await readJson(c.req.raw);
    const code = reqStr(body, "code", 12).replace(/\s/g, "");
    const device = str(body, "deviceName", { max: 60, optional: true });
    const now = c.get("now");
    const pairing = await first<{ family_id: string; child_id: string; expires_at: number }>(c.env.DB, "SELECT * FROM pairing_codes WHERE code = ?", code);
    if (!pairing || pairing.expires_at < now) throw new HTTPException(400, { message: "Code invalide ou expiré" });
    await run(c.env.DB, "DELETE FROM pairing_codes WHERE code = ?", code);
    const token = await openSession(c.env.DB, { familyId: pairing.family_id, parentId: null, childId: pairing.child_id, device }, now);
    return c.json({ token, kind: "child" });
  })
  /** Le parent connecté change son propre mot de passe ; ses autres appareils sont déconnectés. */
  .post("/password", requireParent, async (c) => {
    const s = c.get("session");
    const body = await readJson(c.req.raw);
    const current = reqStr(body, "currentPassword", 200);
    const next = reqStr(body, "newPassword", 200);
    if (next.length < 8) throw new HTTPException(400, { message: "Mot de passe : 8 caractères minimum" });
    const parent = await first<ParentRow>(c.env.DB, "SELECT * FROM parents WHERE id = ?", s.parentId);
    const ok = parent ? safeEqual(await hashPassword(current, parent.salt), parent.password_hash) : false;
    if (!parent || !ok) throw new HTTPException(400, { message: "Mot de passe actuel incorrect" });
    const { hash, salt } = await newCredentials(next);
    const here = await sha256((c.req.header("Authorization") ?? "").slice(7));
    const db = c.env.DB;
    await db.batch([
      stmt(db, "UPDATE parents SET password_hash = ?, salt = ? WHERE id = ?", hash, salt, parent.id),
      stmt(db, "DELETE FROM sessions WHERE parent_id = ? AND token_hash <> ?", parent.id, here),
    ]);
    return c.json({ ok: true });
  })
  .post("/logout", requireAny, async (c) => {
    const token = (c.req.header("Authorization") ?? "").slice(7);
    await run(c.env.DB, "DELETE FROM sessions WHERE token_hash = ?", await sha256(token));
    return c.json({ ok: true });
  })
  .get("/me", requireAny, async (c) => {
    const s = c.get("session");
    const family = await first<FamilyRow>(c.env.DB, "SELECT * FROM families WHERE id = ?", s.familyId);
    if (!family) throw new HTTPException(401, { message: "Famille introuvable" });
    const parent = s.parentId ? await first<{ id: string; name: string; email: string }>(c.env.DB, "SELECT id, name, email FROM parents WHERE id = ?", s.parentId) : null;
    const childRow = s.childId ? await first<ChildRow>(c.env.DB, "SELECT * FROM children WHERE id = ?", s.childId) : null;
    return c.json({
      kind: s.kind,
      family: familyView(family),
      parent,
      child: childRow ? await childSummary(c.env.DB, childRow) : null,
    });
  });
