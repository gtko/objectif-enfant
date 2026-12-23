import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Session } from "./env";
import { requireParent } from "./auth-middleware";
import { all, first, newId, run, stmt } from "./platform/db";
import { newCredentials } from "./platform/crypto";
import { daysToMask, isDaily, maskToDays, MAX_INTEREST, MAX_JOKERS, MAX_STREAK_BONUS } from "@objectif-enfant/core";
import { int, intList, notFound, readJson, reqStr, str, type Json } from "./platform/input";
import { startInterest } from "./platform/interest";
import { familyView } from "./platform/views";
import { runBilan } from "./platform/bilan";
import { reopenDay } from "./platform/reopen";
import { loadFamily, moveOpenPeriods } from "./platform/weeks";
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

/**
 * La méthode de la famille : classique (les points sont donnés, une règle oubliée en retire) ou positive (la période part de zéro,
 * une règle oubliée coûte un joker lié à un privilège du soir). Elle s'applique à la période suivante : celle en cours garde ses règles.
 */
async function saveMethod(db: D1Database, familyId: string, body: Json): Promise<void> {
  const positive = typeof body.positive === "boolean" ? Number(body.positive) : null;
  const jokers = int(body, "jokers", { min: 0, max: MAX_JOKERS }, true);
  const privilege = typeof body.jokerPrivilege === "string" ? body.jokerPrivilege.trim().slice(0, 80) : null;
  // missions cochées par l'enfant : comptées toutes seules au bilan (true) ou validées par un parent (false)
  const autoClaims = typeof body.autoClaims === "boolean" ? Number(body.autoClaims) : null;
  await run(db, `UPDATE families SET positive = COALESCE(?, positive), jokers = COALESCE(?, jokers), joker_privilege = COALESCE(?, joker_privilege),
    auto_claims = COALESCE(?, auto_claims) WHERE id = ?`, positive, jokers, privilege, autoClaims, familyId);
}

export const familyRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => {
    const s = c.get("session");
    const family = await first<FamilyRow>(c.env.DB, "SELECT * FROM families WHERE id = ?", s.familyId);
    const parents = await all<{ id: string; name: string; email: string }>(c.env.DB, "SELECT id, name, email FROM parents WHERE family_id = ?", s.familyId);
    return c.json({ family: family ? familyView(family) : null, parents });
  })
  /**
   * Réglages. Changer les jours de validation (ex. passer d'un bilan par semaine à une validation chaque soir) solde
   * tout de suite la période en cours : ses points vont dans les cagnottes et la suivante suit le nouveau rythme.
   * Changer seulement l'heure déplace la fin de la période en cours, sans bilan. Les autres réglages s'appliquent à la période suivante. Activer les intérêts fait démarrer leur première semaine maintenant.
   */
  .patch("/", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const body = await readJson(c.req.raw);
    const name = str(body, "name", { max: 60, optional: true });
    const timezone = str(body, "timezone", { max: 60, optional: true });
    if (timezone && !validTimezone(timezone)) throw new HTTPException(400, { message: "Fuseau horaire inconnu" });
    const points = int(body, "periodPoints", { min: 1, max: 1000 }, true);
    const cpp = int(body, "centsPerPoint", { min: 1, max: 10_000 }, true);
    const days = intList(body, "settleDays", { min: 0, max: 6 });
    const hour = int(body, "settleHour", { min: 0, max: 23 }, true);
    const interest = int(body, "interestPercent", { min: 0, max: MAX_INTEREST }, true);
    const streak = int(body, "streakBonus", { min: 0, max: MAX_STREAK_BONUS }, true);
    const before = await loadFamily(db, s.familyId);
    await run(
      db,
      `UPDATE families SET name = COALESCE(?, name), timezone = COALESCE(?, timezone), weekly_points = COALESCE(?, weekly_points),
       cents_per_point = COALESCE(?, cents_per_point), settle_days = COALESCE(?, settle_days), settle_hour = COALESCE(?, settle_hour),
       interest_percent = COALESCE(?, interest_percent), streak_bonus = COALESCE(?, streak_bonus) WHERE id = ?`,
      name, timezone, points, cpp, days && daysToMask(days), hour, interest, streak, s.familyId,
    );
    await saveMethod(db, s.familyId, body);
    const family = await loadFamily(db, s.familyId);
    if (before.interest_percent === 0 && family.interest_percent > 0) await startInterest(db, s.familyId, c.get("now"));
    const sameRhythm = family.settle_days === before.settle_days;
    // même rythme mais autre heure (ou autre fuseau) : la période en cours se termine à la nouvelle heure, sans bilan
    if (sameRhythm && (family.settle_hour !== before.settle_hour || family.timezone !== before.timezone)) await moveOpenPeriods(db, family);
    const settled = sameRhythm
      ? []
      : await runBilan(db, c.get("now"), { familyId: s.familyId, mode: "replan", daily: isDaily(maskToDays(before.settle_days)) });
    return c.json({ family: familyView(family), settled: settled.length });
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
  /**
   * Validation avant l'heure pour toute la famille (« Valider la journée », « Faire le bilan maintenant »).
   * Une validation dans la nuit compte pour la veille. Une journée déjà validée ne l'est pas une seconde fois : settled vaut alors 0.
   */
  .post("/settle-now", async (c) => {
    const s = c.get("session");
    const results = await runBilan(c.env.DB, c.get("now"), { familyId: s.familyId, mode: "manual" });
    return c.json({ settled: results.length, results });
  })
  /**
   * « Rouvrir la journée » : annule la dernière validation de la journée vécue pour toute la famille. Les points versés sont repris,
   * la journée continue et se valide de nouveau. spent : enfants qui ont déjà dépensé ces points, leur journée reste validée.
   */
  .post("/reopen-day", async (c) => {
    const db = c.env.DB;
    const family = await loadFamily(db, c.get("session").familyId);
    if (!isDaily(maskToDays(family.settle_days))) throw new HTTPException(409, { message: "Seule une journée se rouvre, pas une semaine" });
    return c.json(await reopenDay(db, family, c.get("now")));
  });
