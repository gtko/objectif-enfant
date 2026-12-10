import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireParent } from "./auth-middleware";
import { all, first, newId, run } from "./platform/db";
import { int, notFound, readJson, reqStr, str } from "./platform/input";
import type { BehaviorRow } from "./platform/rows";

const view = (b: BehaviorRow) => ({ id: b.id, kind: b.kind, title: b.title, emoji: b.emoji, points: b.points, active: b.active === 1, sort: b.sort });

export const behaviorRoutes = new Hono<AppEnv>()
  .use(requireParent)
  .get("/", async (c) => {
    const rows = await all<BehaviorRow>(c.env.DB, "SELECT * FROM behaviors WHERE family_id = ? ORDER BY kind DESC, sort, created_at", c.get("session").familyId);
    return c.json({ behaviors: rows.map(view) });
  })
  .post("/", async (c) => {
    const body = await readJson(c.req.raw);
    const kind = reqStr(body, "kind", 10);
    if (kind !== "rule" && kind !== "bonus") throw new HTTPException(400, { message: "kind doit valoir rule ou bonus" });
    const id = newId();
    await run(c.env.DB, "INSERT INTO behaviors (id, family_id, kind, title, emoji, points, sort, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      id, c.get("session").familyId, kind, reqStr(body, "title", 80), str(body, "emoji", { max: 16, optional: true }) ?? "⭐",
      int(body, "points", { min: 1, max: 50 }, true) ?? 1, int(body, "sort", { min: 0, max: 1000 }, true) ?? 100, c.get("now"));
    const row = await first<BehaviorRow>(c.env.DB, "SELECT * FROM behaviors WHERE id = ?", id);
    return c.json({ behavior: row ? view(row) : null }, 201);
  })
  .patch("/:id", async (c) => {
    const s = c.get("session");
    const id = c.req.param("id");
    const body = await readJson(c.req.raw);
    const active = body.active === undefined ? null : body.active ? 1 : 0;
    const changes = await run(c.env.DB, "UPDATE behaviors SET title = COALESCE(?, title), emoji = COALESCE(?, emoji), points = COALESCE(?, points), sort = COALESCE(?, sort), active = COALESCE(?, active) WHERE id = ? AND family_id = ?",
      str(body, "title", { max: 80, optional: true }), str(body, "emoji", { max: 16, optional: true }), int(body, "points", { min: 1, max: 50 }, true),
      int(body, "sort", { min: 0, max: 1000 }, true), active, id, s.familyId);
    if (changes === 0) notFound("Règle");
    const row = await first<BehaviorRow>(c.env.DB, "SELECT * FROM behaviors WHERE id = ?", id);
    return c.json({ behavior: row ? view(row) : null });
  })
  .delete("/:id", async (c) => {
    const changes = await run(c.env.DB, "DELETE FROM behaviors WHERE id = ? AND family_id = ?", c.req.param("id"), c.get("session").familyId);
    if (changes === 0) notFound("Règle");
    return c.json({ ok: true });
  });
