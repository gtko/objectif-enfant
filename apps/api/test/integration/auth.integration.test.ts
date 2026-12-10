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

describe("mots de passe et second parent", () => {
  const signup = async () => {
    const email = `mdp-${crypto.randomUUID()}@exemple.fr`;
    const res = await h.call("/auth/signup", { body: { email, password: "motdepasse", name: "Papa" } });
    return { email, token: res.json.token as string };
  };
  const login = (email: string, password: string) => h.call("/auth/login", { body: { email, password } });

  it("change son mot de passe avec l'ancien, et déconnecte ses autres appareils", async () => {
    const { email, token } = await signup();
    const phone = (await login(email, "motdepasse")).json.token as string;
    const wrong = await h.call("/auth/password", { token, body: { currentPassword: "pas-le-bon", newPassword: "nouveau-secret" } });
    expect(wrong.status).toBe(400);
    expect(wrong.json.error).toBe("Mot de passe actuel incorrect");
    expect((await h.call("/auth/password", { token, body: { currentPassword: "motdepasse", newPassword: "court" } })).status).toBe(400);
    expect((await h.call("/auth/password", { body: { currentPassword: "motdepasse", newPassword: "nouveau-secret" } })).status).toBe(401);
    expect((await h.call("/auth/password", { token, body: { currentPassword: "motdepasse", newPassword: "nouveau-secret" } })).status).toBe(200);
    expect((await login(email, "motdepasse")).status).toBe(401);
    expect((await login(email, "nouveau-secret")).status).toBe(200);
    expect((await h.call("/auth/me", { token })).status).toBe(200);
    expect((await h.call("/auth/me", { token: phone })).status).toBe(401);
  });

  it("la tablette d'un enfant ne peut pas changer de mot de passe", async () => {
    const { parent, childId } = await familyWithChild(h, "Mdp");
    const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
    const kid = (await h.call("/auth/pair", { body: { code: code.code } })).json.token as string;
    expect((await h.call("/auth/password", { token: kid, body: { currentPassword: "motdepasse", newPassword: "nouveau-secret" } })).status).toBe(401);
  });

  it("un parent réinitialise le mot de passe de l'autre, puis le retire", async () => {
    const { token } = await signup();
    const email = `maman-${crypto.randomUUID()}@exemple.fr`;
    const added = await h.call("/family/parents", { token, body: { name: "Maman", email, password: "provisoire" } });
    expect(added.status).toBe(201);
    const otherId = added.json.parent.id as string;
    const other = (await login(email, "provisoire")).json.token as string;
    const { json: fam } = await h.call("/family", { token });
    expect(fam.parents.map((p: { name: string }) => p.name).sort()).toEqual(["Maman", "Papa"]);
    const me = (await h.call("/auth/me", { token })).json.parent.id as string;

    expect((await h.call(`/family/parents/${otherId}/password`, { token, body: { password: "court" } })).status).toBe(400);
    expect((await h.call(`/family/parents/${me}/password`, { token, body: { password: "nouveau-provisoire" } })).status).toBe(400);
    expect((await h.call(`/family/parents/${otherId}/password`, { token, body: { password: "nouveau-provisoire" } })).status).toBe(200);
    expect((await login(email, "provisoire")).status).toBe(401);
    expect((await h.call("/auth/me", { token: other })).status).toBe(401);
    expect((await login(email, "nouveau-provisoire")).status).toBe(200);

    expect((await h.call(`/family/parents/${me}`, { token, method: "DELETE" })).status).toBe(400);
    expect((await h.call(`/family/parents/${otherId}`, { token, method: "DELETE" })).status).toBe(200);
    expect((await login(email, "nouveau-provisoire")).status).toBe(401);
    expect((await h.call("/family", { token })).json.parents).toHaveLength(1);
    expect((await h.call(`/family/parents/${otherId}`, { token, method: "DELETE" })).status).toBe(404);
  });

  it("un parent d'une autre famille est introuvable", async () => {
    const a = await signup();
    const b = await signup();
    const idB = (await h.call("/auth/me", { token: b.token })).json.parent.id as string;
    expect((await h.call(`/family/parents/${idB}/password`, { token: a.token, body: { password: "nouveau-provisoire" } })).status).toBe(404);
    expect((await h.call(`/family/parents/${idB}`, { token: a.token, method: "DELETE" })).status).toBe(404);
    expect((await login(b.email, "motdepasse")).status).toBe(200);
  });
});
