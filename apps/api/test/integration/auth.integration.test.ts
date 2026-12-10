/** Comptes et sessions sur le vrai Worker : inscription, connexion, appairage de la tablette, cloisonnement parent/enfant. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

describe("authentification", () => {
  it("refuse un mauvais mot de passe et accepte le bon", async () => {
    const email = `auth-${crypto.randomUUID()}@exemple.fr`;
    expect((await h.call("/auth/signup", { body: { email, password: "motdepasse", name: "Papa" } })).status).toBe(201);
    expect((await h.call("/auth/signup", { body: { email, password: "motdepasse", name: "Papa" } })).status).toBe(409);
    expect((await h.call("/auth/login", { body: { email, password: "pas-le-bon" } })).status).toBe(401);
    const ok = await h.call("/auth/login", { body: { email, password: "motdepasse" } });
    expect(ok.status).toBe(200);
    expect((await h.call("/auth/me", { token: ok.json.token })).json.kind).toBe("parent");
  });

  it("sans jeton, les routes parent sont fermées", async () => {
    expect((await h.call("/children")).status).toBe(401);
    expect((await h.call("/health")).json).toEqual({ ok: true });
  });

  it("la tablette appairée voit sa cagnotte mais pas les routes parent", async () => {
    const { parent, childId } = await familyWithChild(h, "Tab");
    const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
    const pair = await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } });
    const kid = pair.json.token as string;
    expect((await h.call("/children", { token: kid })).status).toBe(401);
    expect((await h.call("/kid", { token: kid })).json.child.id).toBe(childId);
    expect((await h.call("/auth/pair", { body: { code: code.code, deviceName: "Encore" } })).status).toBeGreaterThanOrEqual(400);
  });
});
