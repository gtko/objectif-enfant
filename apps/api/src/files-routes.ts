import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { requireParent } from "./auth-middleware";
import { newId } from "./platform/db";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MAX_BYTES = 2 * 1024 * 1024;

/** Images (avatars, récompenses) dans R2. Les clés sont aléatoires et non devinables. */
export const fileRoutes = new Hono<AppEnv>()
  .post("/", requireParent, async (c) => {
    const type = c.req.header("Content-Type") ?? "";
    const ext = TYPES[type];
    if (!ext) throw new HTTPException(415, { message: "Image PNG, JPEG, WebP ou GIF attendue" });
    const data = await c.req.arrayBuffer();
    if (data.byteLength === 0 || data.byteLength > MAX_BYTES) throw new HTTPException(413, { message: "Image de 2 Mo maximum" });
    const key = `${c.get("session").familyId}/${newId()}.${ext}`;
    await c.env.FILES.put(key, data, { httpMetadata: { contentType: type } });
    return c.json({ key, url: `/api/files/${key}` }, 201);
  })
  .get("/*", async (c) => {
    const key = c.req.path.replace(/^\/api\/files\//, "");
    const obj = await c.env.FILES.get(key);
    if (!obj) throw new HTTPException(404, { message: "Fichier introuvable" });
    return new Response(obj.body, {
      headers: { "Content-Type": obj.httpMetadata?.contentType ?? "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  });
