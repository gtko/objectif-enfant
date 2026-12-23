import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { applyDelta, isPositivePeriod, xpGain } from "@objectif-enfant/core";
import type { AppEnv } from "./env";
import { requireParent } from "./auth-middleware";
import { all, first, newId, run, stmt } from "./platform/db";
import { randomDigits } from "./platform/crypto";
import { int, notFound, readJson, reqStr, str } from "./platform/input";
import { childEvents, childSummary, eventView, findChild } from "./platform/views";
import { currentScore, ensureOpenWeek, loadFamily, setPresence } from "./platform/weeks";
import type { BehaviorRow, ChildRow, EventRow, WeekRow } from "./platform/rows";

const COLOR = /^#[0-9a-fA-F]{6}$/;
/** Un coup de cœur reste un petit geste : au plus 20 points d'un coup. */
const MAX_SURPRISE = 20;
const SURPRISE_ART = "i:bh-heart";

async function mustChild(db: D1Database, familyId: string, childId: string): Promise<ChildRow> {
  return (await findChild(db, familyId, childId)) ?? notFound("Enfant");
}

/** Points d'un appui : ceux de la règle ou de la bonne action, sauf si le parent choisit un autre montant pour une bonne action. */
function tapPoints(body: Record<string, unknown>, behavior: BehaviorRow | null): number {
  if (!behavior) return int(body, "points", { min: 1, max: 100 }) as number;
  const chosen = behavior.kind === "bonus" ? int(body, "points", { min: 1, max: 50 }, true) : null;
  return chosen ?? behavior.points;
}

export const childrenRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => {
    const s = c.get("session");
    const rows = await all<ChildRow>(c.env.DB, "SELECT * FROM children WHERE family_id = ? AND archived = 0 ORDER BY created_at", s.familyId);
    return c.json({ children: await Promise.all(rows.map((r) => childSummary(c.env.DB, r))) });
  })
  .post("/", async (c) => {
    const s = c.get("session");
    const body = await readJson(c.req.raw);
    const name = reqStr(body, "name", 40);
    const emoji = str(body, "emoji", { max: 16, optional: true }) ?? "🦊";
    const color = str(body, "color", { max: 7, optional: true }) ?? "#ff8a3d";
    if (!COLOR.test(color)) throw new HTTPException(400, { message: "Couleur invalide" });
    const id = newId();
    const now = c.get("now");
    await run(c.env.DB, "INSERT INTO children (id, family_id, name, emoji, color, created_at, interest_paid_at) VALUES (?, ?, ?, ?, ?, ?, ?)", id, s.familyId, name, emoji, color, now, now);
    await ensureOpenWeek(c.env.DB, await loadFamily(c.env.DB, s.familyId), id, now);
    return c.json({ child: await childSummary(c.env.DB, await mustChild(c.env.DB, s.familyId, id)) }, 201);
  })
  .get("/:id", async (c) => {
    const s = c.get("session");
    const child = await mustChild(c.env.DB, s.familyId, c.req.param("id"));
    return c.json({ child: await childSummary(c.env.DB, child), events: await childEvents(c.env.DB, child.id, 100) });
  })
  .patch("/:id", async (c) => {
    const s = c.get("session");
    const child = await mustChild(c.env.DB, s.familyId, c.req.param("id"));
    const body = await readJson(c.req.raw);
    const color = str(body, "color", { max: 7, optional: true });
    if (color && !COLOR.test(color)) throw new HTTPException(400, { message: "Couleur invalide" });
    const avatarKey = str(body, "avatarKey", { max: 120, optional: true });
    const onDemand = typeof body.onDemand === "boolean" ? Number(body.onDemand) : null;
    await run(c.env.DB, "UPDATE children SET name = COALESCE(?, name), emoji = COALESCE(?, emoji), color = COALESCE(?, color), avatar_key = COALESCE(?, avatar_key), on_demand = COALESCE(?, on_demand) WHERE id = ?",
      str(body, "name", { max: 40, optional: true }), str(body, "emoji", { max: 16, optional: true }), color, avatarKey, onDemand, child.id);
    // Passer en « pas là tous les jours » met tout de suite la période en cours en pause ; revenir en arrière la débloque.
    if (onDemand !== null && onDemand !== child.on_demand) {
      await setPresence(c.env.DB, await loadFamily(c.env.DB, s.familyId), { childId: child.id, present: onDemand === 0, now: c.get("now") });
    }
    return c.json({ child: await childSummary(c.env.DB, await mustChild(c.env.DB, s.familyId, child.id)) });
  })
  .delete("/:id", async (c) => {
    const s = c.get("session");
    const child = await mustChild(c.env.DB, s.familyId, c.req.param("id"));
    await run(c.env.DB, "UPDATE children SET archived = 1 WHERE id = ?", child.id);
    await run(c.env.DB, "DELETE FROM sessions WHERE child_id = ?", child.id);
    return c.json({ ok: true });
  })
  /** Débloque la période en cours d'un enfant (il est avec la famille) ou la remet en pause. */
  .post("/:id/presence", async (c) => {
    const s = c.get("session");
    const child = await mustChild(c.env.DB, s.familyId, c.req.param("id"));
    const present = (await readJson(c.req.raw)).present;
    if (typeof present !== "boolean") throw new HTTPException(400, { message: "present doit valoir true ou false" });
    await setPresence(c.env.DB, await loadFamily(c.env.DB, s.familyId), { childId: child.id, present, now: c.get("now") });
    return c.json({ child: await childSummary(c.env.DB, child) });
  })
  /** Code à 6 chiffres, valable 15 minutes, pour connecter la tablette de l'enfant. */
  .post("/:id/pairing-code", async (c) => {
    const s = c.get("session");
    const child = await mustChild(c.env.DB, s.familyId, c.req.param("id"));
    const code = randomDigits(6);
    const expiresAt = c.get("now") + 15 * 60_000;
    await run(c.env.DB, "DELETE FROM pairing_codes WHERE child_id = ? OR expires_at < ?", child.id, c.get("now"));
    await run(c.env.DB, "INSERT INTO pairing_codes (code, family_id, child_id, expires_at) VALUES (?, ?, ?, ?)", code, s.familyId, child.id, expiresAt);
    return c.json({ code, expiresAt });
  })
  /** Le bouton du parent : -1 pour une règle non respectée, les points choisis (1 par défaut) pour une bonne action. */
  .post("/:id/events", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const now = c.get("now");
    const child = await mustChild(db, s.familyId, c.req.param("id"));
    const body = await readJson(c.req.raw);
    const behaviorId = str(body, "behaviorId", { max: 64, optional: true });
    const behavior = behaviorId
      ? ((await first<BehaviorRow>(db, "SELECT * FROM behaviors WHERE id = ? AND family_id = ?", behaviorId, s.familyId)) ?? notFound("Règle"))
      : null;
    const kind = behavior ? (behavior.kind === "rule" ? "penalty" : "bonus") : reqStr(body, "kind", 10);
    if (kind !== "penalty" && kind !== "bonus") throw new HTTPException(400, { message: "kind doit valoir penalty ou bonus" });
    const points = tapPoints(body, behavior);
    const label = behavior?.title ?? reqStr(body, "label", 80);
    const emoji = behavior?.emoji ?? str(body, "emoji", { max: 16, optional: true }) ?? (kind === "penalty" ? "😬" : "🌟");
    const week = await ensureOpenWeek(db, await loadFamily(db, s.familyId), child.id, now);
    if (week.max_points === 0) throw new HTTPException(409, { message: `La période de ${child.name} est en pause : débloque-la d'abord` });
    const score = await currentScore(db, week);
    // Période positive : une règle oubliée ne retire aucun point, elle est notée et coûte un joker de la période.
    const joker = kind === "penalty" && isPositivePeriod(week.base_points, week.max_points);
    const delta = joker ? 0 : applyDelta(score, kind === "penalty" ? -points : points, week.max_points);
    if (delta === 0 && !joker) {
      const message = kind === "bonus" ? `Plafond de ${week.max_points} points déjà atteint` : "Plus aucun point à retirer";
      throw new HTTPException(409, { message });
    }
    const id = newId();
    await run(db, "INSERT INTO events (id, family_id, child_id, week_id, kind, behavior_id, label, emoji, delta, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      id, s.familyId, child.id, week.id, kind, behavior?.id ?? null, label, emoji, delta, str(body, "note", { max: 200, optional: true }), s.parentId, now);
    const event = await first<EventRow>(db, "SELECT * FROM events WHERE id = ?", id);
    return c.json({ event: event ? eventView(event) : null, child: await childSummary(db, child) }, 201);
  })
  /** Correction manuelle de la cagnotte (ex. reprise d'un ancien système). */
  .post("/:id/adjust", async (c) => {
    const s = c.get("session");
    const child = await mustChild(c.env.DB, s.familyId, c.req.param("id"));
    const body = await readJson(c.req.raw);
    const delta = int(body, "delta", { min: -100_000, max: 100_000 }) as number;
    if (child.wallet + delta < 0) throw new HTTPException(409, { message: "La cagnotte ne peut pas devenir négative" });
    const label = str(body, "label", { max: 80, optional: true }) ?? "Ajustement de la cagnotte";
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE children SET wallet = wallet + ? WHERE id = ?").bind(delta, child.id),
      c.env.DB.prepare("INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_by, created_at) VALUES (?, ?, ?, 'adjust', ?, '🪙', ?, ?, ?)")
        .bind(newId(), s.familyId, child.id, label, delta, s.parentId, c.get("now")),
    ]);
    return c.json({ child: await childSummary(c.env.DB, await mustChild(c.env.DB, s.familyId, child.id)) });
  })
  /**
   * Coup de cœur : des points surprise pour une belle initiative, hors barème.
   * Ils vont droit dans la cagnotte, sans passer par les points de la période ni par son plafond.
   */
  .post("/:id/surprise", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const child = await mustChild(db, s.familyId, c.req.param("id"));
    const body = await readJson(c.req.raw);
    const points = int(body, "points", { min: 1, max: MAX_SURPRISE }) as number;
    const reason = str(body, "label", { max: 80, optional: true });
    const id = newId();
    await db.batch([
      stmt(db, "UPDATE children SET wallet = wallet + ?, xp = xp + ?, hearts = hearts + 1 WHERE id = ? AND archived = 0", points, xpGain(points), child.id),
      stmt(db, "INSERT INTO events (id, family_id, child_id, kind, label, emoji, delta, created_by, created_at) SELECT ?, ?, ?, 'adjust', ?, ?, ?, ?, ? WHERE changes() = 1",
        id, s.familyId, child.id, reason ? `Coup de cœur : ${reason}` : "Coup de cœur", SURPRISE_ART, points, s.parentId, c.get("now")),
    ]);
    const event = await first<EventRow>(db, "SELECT * FROM events WHERE id = ?", id);
    return c.json({ event: event ? eventView(event) : null, child: await childSummary(db, await mustChild(db, s.familyId, child.id)) }, 201);
  })
  /**
   * Nettoie l'historique d'un enfant : bilans passés, corrections, achats et appuis annulés disparaissent.
   * Les points de la période en cours restent. Avec emptyWallet, la cagnotte repart aussi de zéro.
   */
  .post("/:id/clear-history", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const child = await mustChild(db, s.familyId, c.req.param("id"));
    const emptyWallet = (await readJson(c.req.raw)).emptyWallet === true;
    const open = await first<WeekRow>(db, "SELECT * FROM weeks WHERE child_id = ? AND status = 'open'", child.id);
    const written = await db.batch([
      stmt(db, "DELETE FROM events WHERE child_id = ? AND (week_id IS NULL OR week_id <> ? OR undone_at IS NOT NULL)", child.id, open?.id ?? ""),
      stmt(db, "DELETE FROM weeks WHERE child_id = ? AND status = 'settled'", child.id),
      // Remise à zéro : écrire 0 deux fois donne toujours 0, aucun risque de double effet.
      ...(emptyWallet ? [stmt(db, "UPDATE children SET wallet = 0 WHERE id = ?", child.id)] : []),
    ]);
    return c.json({ removed: written[0]?.meta.changes ?? 0, child: await childSummary(db, await mustChild(db, s.familyId, child.id)) });
  });

/** Annulation d'un appui par erreur (seulement tant que la période n'est pas validée). */
export const eventRoutes = new Hono<AppEnv>().use(requireParent).post("/:id/undo", async (c) => {
  const s = c.get("session");
  const db = c.env.DB;
  const event = await first<EventRow>(db, "SELECT * FROM events WHERE id = ? AND family_id = ?", c.req.param("id"), s.familyId);
  if (!event) notFound("Événement");
  if (event.kind !== "penalty" && event.kind !== "bonus") throw new HTTPException(400, { message: "Seuls les points en cours s'annulent" });
  const week = await first<WeekRow>(db, "SELECT * FROM weeks WHERE id = ?", event.week_id);
  if (!week || week.status !== "open") throw new HTTPException(409, { message: "Ces points sont déjà validés" });
  await run(db, "UPDATE events SET undone_at = ? WHERE id = ? AND undone_at IS NULL", c.get("now"), event.id);
  const child = await mustChild(db, s.familyId, event.child_id);
  return c.json({ child: await childSummary(db, child) });
});
