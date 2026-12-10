import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { giftAmount, MAX_POT_TARGET, MAX_TEAM_BONUS, MIN_POT_TARGET, potLeft } from "@objectif-enfant/core";
import type { AppEnv } from "./env";
import { requireChild, requireParent } from "./auth-middleware";
import { first, run } from "./platform/db";
import { int, notFound, readJson, reqStr, str } from "./platform/input";
import { cancelPot, createPot, currentPot, giveToPot, potView, type PotRow } from "./platform/pot";
import { childSummary, findChild } from "./platform/views";

const DEFAULT_POT_ART = "i:mascot-cheer";

/** Parent : le projet de famille (un seul en cours), à créer, fêter une fois atteint, ou annuler en remboursant les enfants. */
export const potRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => c.json({ pot: await potView(c.env.DB, c.get("session").familyId) }))
  .post("/", async (c) => {
    const familyId = c.get("session").familyId;
    const body = await readJson(c.req.raw);
    const created = await createPot(c.env.DB, {
      familyId, title: reqStr(body, "title", 60), emoji: str(body, "emoji", { max: 40, optional: true }) ?? DEFAULT_POT_ART,
      target: int(body, "targetPoints", { min: MIN_POT_TARGET, max: MAX_POT_TARGET }) as number,
      teamBonus: int(body, "teamBonus", { min: 0, max: MAX_TEAM_BONUS }, true) ?? 0, now: c.get("now"),
    });
    if (!created) throw new HTTPException(409, { message: "Un projet de famille est déjà en cours" });
    return c.json({ pot: await potView(c.env.DB, familyId) }, 201);
  })
  /** Le projet atteint a été fêté : il laisse la place au suivant. */
  .post("/:id/done", async (c) => {
    const changed = await run(c.env.DB, "UPDATE pots SET status = 'done', closed_at = ? WHERE id = ? AND family_id = ? AND status = 'reached'",
      c.get("now"), c.req.param("id"), c.get("session").familyId);
    if (changed === 0) throw new HTTPException(409, { message: "Ce projet n'est pas encore atteint" });
    return c.json({ ok: true });
  })
  .post("/:id/cancel", async (c) => {
    const pot = await first<PotRow>(c.env.DB, "SELECT * FROM pots WHERE id = ? AND family_id = ?", c.req.param("id"), c.get("session").familyId);
    if (!pot) notFound("Projet");
    const refunded = await cancelPot(c.env.DB, pot, c.get("now"));
    if (!refunded) throw new HTTPException(409, { message: "Ce projet est déjà atteint : il ne peut plus être annulé" });
    return c.json({ refunded });
  });

/** Tablette : l'enfant verse des points de sa cagnotte dans le projet de famille. */
export const kidPotRoutes = new Hono<AppEnv>()
  .use(requireChild)
  .post("/", async (c) => {
    const s = c.get("session");
    const db = c.env.DB;
    const child = (s.childId ? await findChild(db, s.familyId, s.childId) : null) ?? notFound("Enfant");
    const asked = int(await readJson(c.req.raw), "points", { min: 1, max: MAX_POT_TARGET }) as number;
    const pot = await currentPot(db, s.familyId);
    if (!pot) notFound("Projet de famille");
    const points = giftAmount(asked, child.wallet, pot.status === "active" ? potLeft(pot.saved_points, pot.target_points) : 0);
    if (points === 0) throw new HTTPException(409, { message: child.wallet === 0 ? "Ta cagnotte est vide pour l'instant" : "La cagnotte de la famille est déjà pleine" });
    const given = await giveToPot(db, { pot, childId: child.id, points, now: c.get("now") });
    if (!given) throw new HTTPException(409, { message: "Ce versement n'est plus possible : regarde ta cagnotte" });
    const after = await findChild(db, s.familyId, child.id);
    return c.json({ given: points, pot: await potView(db, s.familyId), child: after ? await childSummary(db, after) : null }, 201);
  });
