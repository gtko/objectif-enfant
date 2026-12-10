import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireParent } from "./auth-middleware";
import { all, first, run } from "./platform/db";
import { int, readJson, str } from "./platform/input";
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
  /** Clôture immédiate de la semaine pour toute la famille (bouton « faire le bilan maintenant »). */
  .post("/settle-now", async (c) => {
    const s = c.get("session");
    const settled = await settleDue(c.env.DB, c.get("now"), { familyId: s.familyId, force: true });
    return c.json({ settled });
  });
