/**
 * Parcours complet contre un Worker local : `pnpm --filter api dev` puis
 * `E2E_URL=http://localhost:8787 pnpm --filter api test`. Ignoré sans E2E_URL.
 */
import { describe, expect, it } from "vitest";

const BASE = process.env.E2E_URL;

async function call(path: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json", ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : null,
  });
  return { status: res.status, json: (await res.json()) as any };
}

describe.skipIf(!BASE)("parcours famille de bout en bout", () => {
  it("inscription, -1, bonus plafonné, clôture, achat, remboursement", async () => {
    const email = `p${Date.now()}@exemple.fr`;
    const signup = await call("/auth/signup", { body: { email, password: "motdepasse", name: "Papa" } });
    expect(signup.status).toBe(201);
    const P = signup.json.token as string;

    const { json: beh } = await call("/behaviors", { token: P });
    const rule = beh.behaviors.find((b: any) => b.kind === "rule" && b.points === 1);
    const bonus = beh.behaviors.find((b: any) => b.kind === "bonus");

    const { json: created } = await call("/children", { token: P, body: { name: "Léo", emoji: "🐯" } });
    const kidId = created.child.id;
    expect(created.child.week.score).toBe(50);

    const minus = await call(`/children/${kidId}/events`, { token: P, body: { behaviorId: rule.id } });
    expect(minus.json.child.week.score).toBe(49);
    await call(`/children/${kidId}/events`, { token: P, body: { behaviorId: rule.id } });
    // bonus +1 : revient à 49 ; puis +1 → 50 ; puis refus (plafond)
    await call(`/children/${kidId}/events`, { token: P, body: { behaviorId: bonus.id } });
    const b2 = await call(`/children/${kidId}/events`, { token: P, body: { behaviorId: bonus.id } });
    expect(b2.json.child.week.score).toBe(50);
    const b3 = await call(`/children/${kidId}/events`, { token: P, body: { behaviorId: bonus.id } });
    expect(b3.status).toBe(409);

    // annulation d'un appui par erreur
    const m = await call(`/children/${kidId}/events`, { token: P, body: { behaviorId: rule.id } });
    const undo = await call(`/events/${m.json.event.id}/undo`, { token: P, body: {} });
    expect(undo.json.child.week.score).toBe(50);

    await call(`/children/${kidId}/events`, { token: P, body: { kind: "penalty", points: 5, label: "Mensonge" } });
    const settle = await call("/family/settle-now", { token: P, body: {} });
    expect(settle.json.settled).toBe(1);
    const after = await call(`/children/${kidId}`, { token: P });
    expect(after.json.child.wallet).toBe(45);
    expect(after.json.child.week.score).toBe(50);

    // tablette de l'enfant
    const { json: code } = await call(`/children/${kidId}/pairing-code`, { token: P, body: {} });
    const pair = await call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } });
    const K = pair.json.token as string;
    expect((await call(`/children`, { token: K })).status).toBe(401);
    const kid = await call("/kid", { token: K });
    expect(kid.json.child.wallet).toBe(45);
    const movie = kid.json.rewards.find((r: any) => r.costPoints === 40);
    const robux = kid.json.rewards.find((r: any) => r.title.includes("Robux"));
    expect(robux.costPoints).toBe(200);
    expect((await call(`/kid/buy/${robux.id}`, { token: K, body: {} })).status).toBe(409);
    const buy = await call(`/kid/buy/${movie.id}`, { token: K, body: {} });
    expect(buy.json.child.wallet).toBe(5);

    const { json: pending } = await call("/redemptions?status=pending", { token: P });
    expect(pending.redemptions).toHaveLength(1);
    await call(`/redemptions/${pending.redemptions[0].id}/cancel`, { token: P, body: {} });
    expect((await call("/kid", { token: K })).json.child.wallet).toBe(45);

    // second parent
    const p2 = await call("/family/parents", { token: P, body: { name: "Maman", email: `m${email}`, password: "motdepasse2" } });
    expect(p2.status).toBe(201);
    const login2 = await call("/auth/login", { body: { email: `m${email}`, password: "motdepasse2" } });
    expect((await call("/children", { token: login2.json.token })).json.children).toHaveLength(1);

    // connexion
    expect((await call("/auth/login", { body: { email, password: "faux-mot-de-passe" } })).status).toBe(401);
    expect((await call("/auth/login", { body: { email, password: "motdepasse" } })).status).toBe(200);
  });
});
