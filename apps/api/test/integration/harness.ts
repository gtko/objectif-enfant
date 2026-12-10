/**
 * Harnais d'intégration : vrai runtime local de Cloudflare (Miniflare via wrangler.getPlatformProxy), D1 en mémoire
 * avec les migrations du dépôt, R2 en mémoire. Les requêtes passent par la vraie application Hono.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";
import { app } from "../../src/app";
import type { Env } from "../../src/env";

export interface Harness {
  readonly env: Env;
  call(path: string, opts?: { method?: string; token?: string; body?: unknown }): Promise<{ status: number; json: any }>;
  dispose(): Promise<void>;
}

// fileURLToPath plutôt que import.meta.dirname : indépendant de la version de @types/node résolue.
const API_ROOT = fileURLToPath(new URL("../../", import.meta.url).href);
const MIGRATIONS = join(API_ROOT, "migrations");

async function migrate(db: D1Database): Promise<void> {
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(MIGRATIONS, file), "utf8")
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n");
    const statements = sql.split(";").map((s) => s.trim()).filter(Boolean);
    await db.batch(statements.map((s) => db.prepare(s)));
  }
}

export async function startHarness(): Promise<Harness> {
  const proxy = await getPlatformProxy<Env>({ configPath: join(API_ROOT, "wrangler.jsonc"), persist: false });
  const env = proxy.env;
  await migrate(env.DB);
  return {
    env,
    async call(path, opts = {}) {
      const init: RequestInit = {
        method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
        headers: { "Content-Type": "application/json", ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
      };
      if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
      const res = await app.fetch(new Request(`http://local/api${path}`, init), env);
      return { status: res.status, json: await res.json() };
    },
    dispose: () => proxy.dispose(),
  };
}

/** Parent inscrit + un enfant : point de départ de la plupart des scénarios. */
export async function familyWithChild(h: Harness, name = "Léo"): Promise<{ parent: string; childId: string }> {
  const signup = await h.call("/auth/signup", { body: { email: `${name}-${crypto.randomUUID()}@exemple.fr`, password: "motdepasse", name: "Papa" } });
  const parent = signup.json.token as string;
  const created = await h.call("/children", { token: parent, body: { name, emoji: "🐯" } });
  return { parent, childId: created.json.child.id as string };
}
