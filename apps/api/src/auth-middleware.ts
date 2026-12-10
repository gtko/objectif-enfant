import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppEnv, Session } from "./env";
import { first, run } from "./platform/db";
import { sha256 } from "./platform/crypto";

interface SessionRow {
  token_hash: string;
  family_id: string;
  parent_id: string | null;
  child_id: string | null;
  kind: "parent" | "child";
  last_seen: number;
}

export const withNow = createMiddleware<AppEnv>(async (c, next) => {
  c.set("now", Date.now());
  await next();
});

function requireKind(kind: Session["kind"] | "any") {
  return createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header("Authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new HTTPException(401, { message: "Connexion requise" });
    const hash = await sha256(token);
    const row = await first<SessionRow>(c.env.DB, "SELECT * FROM sessions WHERE token_hash = ?", hash);
    if (!row || (kind !== "any" && row.kind !== kind)) throw new HTTPException(401, { message: "Session invalide" });
    if (c.get("now") - row.last_seen > 3_600_000) {
      await run(c.env.DB, "UPDATE sessions SET last_seen = ? WHERE token_hash = ?", c.get("now"), hash);
    }
    c.set("session", { kind: row.kind, familyId: row.family_id, parentId: row.parent_id, childId: row.child_id });
    await next();
  });
}

export const requireParent = requireKind("parent");
export const requireChild = requireKind("child");
export const requireAny = requireKind("any");
