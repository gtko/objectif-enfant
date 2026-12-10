// Appels réseau des comptes parents : chemins, méthodes et corps envoyés à l'API.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, tokenStore } from "../src/data/api";

// Projet « logique » (Node) : le stockage du jeton est remplacé par une mémoire le temps du test.
beforeEach(() => {
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

function stubFetch(status = 200, body: unknown = { ok: true }) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const sent = (mock: ReturnType<typeof stubFetch>) => {
  const [url, init] = mock.mock.calls.at(-1) as [string, RequestInit];
  return { url, method: init.method, body: init.body ? JSON.parse(init.body as string) : null, auth: (init.headers as Record<string, string>).Authorization };
};

describe("api : comptes parents", () => {
  it("change son mot de passe avec le jeton de la session", async () => {
    tokenStore.set("jeton");
    const f = stubFetch();
    await api.changePassword({ currentPassword: "ancien", newPassword: "nouveau-secret" });
    expect(sent(f)).toEqual({ url: "/api/auth/password", method: "POST", body: { currentPassword: "ancien", newPassword: "nouveau-secret" }, auth: "Bearer jeton" });
  });

  it("liste, réinitialise et retire les parents", async () => {
    const f = stubFetch(200, { family: { id: "f" }, parents: [{ id: "p2", name: "Maman", email: "m@exemple.fr" }] });
    expect((await api.family()).parents[0]?.name).toBe("Maman");
    expect(sent(f)).toMatchObject({ url: "/api/family", method: "GET" });
    await api.resetParentPassword("p2", "provisoire");
    expect(sent(f)).toMatchObject({ url: "/api/family/parents/p2/password", method: "POST", body: { password: "provisoire" } });
    await api.removeParent("p2");
    expect(sent(f)).toMatchObject({ url: "/api/family/parents/p2", method: "DELETE", body: null });
  });

  it("débloque ou met en pause la période d'un enfant, et nettoie son historique", async () => {
    const f = stubFetch(200, { child: { id: "c2" }, removed: 2 });
    await api.setPresence("c2", true);
    expect(sent(f)).toMatchObject({ url: "/api/children/c2/presence", method: "POST", body: { present: true } });
    await api.setPresence("c2", false);
    expect(sent(f)).toMatchObject({ url: "/api/children/c2/presence", method: "POST", body: { present: false } });
    expect((await api.clearHistory("c2", true)).removed).toBe(2);
    expect(sent(f)).toMatchObject({ url: "/api/children/c2/clear-history", method: "POST", body: { emptyWallet: true } });
  });

  it("offre un coup de cœur, avec ou sans raison", async () => {
    const f = stubFetch(201, { child: { id: "c2" }, event: { id: "e1" } });
    expect((await api.surprise("c2", 3, "a aidé sa sœur")).event.id).toBe("e1");
    expect(sent(f)).toMatchObject({ url: "/api/children/c2/surprise", method: "POST", body: { points: 3, label: "a aidé sa sœur" } });
    await api.surprise("c2", 1);
    expect(sent(f).body).toEqual({ points: 1 });
  });

  it("lit, valide et refuse les missions cochées (côté parent)", async () => {
    const f = stubFetch(200, { claims: [{ id: "k1" }], claim: { id: "k1" }, delta: 1 });
    expect((await api.claims()).claims).toHaveLength(1);
    expect(sent(f)).toMatchObject({ url: "/api/claims", body: null });
    expect((await api.approveClaim("k1")).delta).toBe(1);
    expect(sent(f)).toMatchObject({ url: "/api/claims/k1/approve", method: "POST", body: {} });
    await api.refuseClaim("k1");
    expect(sent(f)).toMatchObject({ url: "/api/claims/k1/refuse", method: "POST", body: {} });
  });

  it("coche et décoche une mission (côté enfant)", async () => {
    const f = stubFetch(201, { missions: [{ id: "b3" }] });
    expect((await api.claimMission("b3")).missions).toHaveLength(1);
    expect(sent(f)).toMatchObject({ url: "/api/kid/claims", method: "POST", body: { behaviorId: "b3" } });
    await api.cancelClaim("k1");
    expect(sent(f)).toMatchObject({ url: "/api/kid/claims/k1", method: "DELETE", body: null });
  });

  it("lit, crée, fête et annule le projet de famille ; la tablette y verse", async () => {
    const f = stubFetch(200, { pot: { id: "p1" }, ok: true, refunded: [], given: 5 });
    expect((await api.pot()).pot?.id).toBe("p1");
    expect(sent(f)).toMatchObject({ url: "/api/pot", body: null });
    await api.createPot({ title: "Parc", emoji: "i:rw-park", targetPoints: 100, teamBonus: 2 });
    expect(sent(f)).toMatchObject({ url: "/api/pot", method: "POST", body: { title: "Parc", emoji: "i:rw-park", targetPoints: 100, teamBonus: 2 } });
    await api.finishPot("p1");
    expect(sent(f)).toMatchObject({ url: "/api/pot/p1/done", method: "POST", body: {} });
    expect((await api.cancelPot("p1")).refunded).toEqual([]);
    expect(sent(f)).toMatchObject({ url: "/api/pot/p1/cancel", method: "POST", body: {} });
    expect((await api.giveToPot(5)).given).toBe(5);
    expect(sent(f)).toMatchObject({ url: "/api/kid/pot", method: "POST", body: { points: 5 } });
  });

  it("remonte le message d'erreur de l'API", async () => {
    stubFetch(400, { error: "Mot de passe actuel incorrect" });
    const err = await api.changePassword({ currentPassword: "x", newPassword: "nouveau-secret" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).message).toBe("Mot de passe actuel incorrect");
  });
});
