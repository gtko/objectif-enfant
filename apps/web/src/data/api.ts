/** Seul point d'accès réseau du front. */
import type { Behavior, Child, Claim, Family, Hero, KidHome, Me, Mission, PointEvent, Pot, Redemption, Reward } from "./types";

const TOKEN_KEY = "oe.token";
/** Vide sur le web (même origine) ; URL du Worker dans l'app Tauri. */
export const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

/** Points versés dans la cagnotte d'un enfant par une validation. */
export type SettledChild = { childId: string; earned: number; max: number };

/** Compte d'un parent de la famille (sans secret). */
export type ParentAccount = NonNullable<Me["parent"]>;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const assetUrl = (path: string | null): string | null => (path ? `${API_BASE}${path}` : null);

async function request<T>(path: string, init: { method?: string; body?: unknown; raw?: Blob } = {}): Promise<T> {
  const token = tokenStore.get();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.raw) headers["Content-Type"] = init.raw.type;
  else if (init.body !== undefined) headers["Content-Type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method: init.method ?? (init.body !== undefined || init.raw ? "POST" : "GET"),
      headers,
      body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : null),
    });
  } catch {
    throw new ApiError(0, "Pas de connexion internet");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Oups, une erreur est survenue");
  return data as T;
}

export const api = {
  signup: (b: { email: string; password: string; name: string; familyName?: string }) => request<{ token: string }>("/auth/signup", { body: b }),
  login: (b: { email: string; password: string }) => request<{ token: string }>("/auth/login", { body: b }),
  pair: (code: string, deviceName: string) => request<{ token: string }>("/auth/pair", { body: { code, deviceName } }),
  logout: () => request<{ ok: true }>("/auth/logout", { body: {} }),
  me: () => request<Me>("/auth/me"),
  changePassword: (b: { currentPassword: string; newPassword: string }) => request<{ ok: true }>("/auth/password", { body: b }),

  family: () => request<{ family: Family; parents: ParentAccount[] }>("/family"),
  updateFamily: (b: Partial<Family>) => request<{ family: Family; settled: number }>("/family", { method: "PATCH", body: b }),
  addParent: (b: { name: string; email: string; password: string }) => request<{ parent: { id: string } }>("/family/parents", { body: b }),
  resetParentPassword: (id: string, password: string) => request<{ ok: true }>(`/family/parents/${id}/password`, { body: { password } }),
  removeParent: (id: string) => request<{ ok: true }>(`/family/parents/${id}`, { method: "DELETE" }),
  reopenDay: () => request<{ reopened: string[]; spent: string[] }>("/family/reopen-day", { body: {} }),
  settleNow: () => request<{ settled: number; results: SettledChild[] }>("/family/settle-now", { body: {} }),

  children: () => request<{ children: Child[] }>("/children"),
  child: (id: string) => request<{ child: Child; events: PointEvent[] }>(`/children/${id}`),
  addChild: (b: { name: string; emoji: string; color: string }) => request<{ child: Child }>("/children", { body: b }),
  updateChild: (id: string, b: Partial<{ name: string; emoji: string; color: string; avatarKey: string; onDemand: boolean }>) =>
    request<{ child: Child }>(`/children/${id}`, { method: "PATCH", body: b }),
  removeChild: (id: string) => request<{ ok: true }>(`/children/${id}`, { method: "DELETE" }),
  pairingCode: (id: string) => request<{ code: string; expiresAt: number }>(`/children/${id}/pairing-code`, { body: {} }),
  tap: (id: string, b: { behaviorId: string; points?: number } | { kind: "penalty" | "bonus"; points: number; label: string; emoji?: string; note?: string }) =>
    request<{ event: PointEvent; child: Child }>(`/children/${id}/events`, { body: b }),
  undo: (eventId: string) => request<{ child: Child }>(`/events/${eventId}/undo`, { body: {} }),
  adjust: (id: string, delta: number, label?: string) => request<{ child: Child }>(`/children/${id}/adjust`, { body: { delta, label } }),
  surprise: (id: string, points: number, label?: string) => request<{ event: PointEvent; child: Child }>(`/children/${id}/surprise`, { body: { points, label } }),
  setPresence: (id: string, present: boolean) => request<{ child: Child }>(`/children/${id}/presence`, { body: { present } }),
  clearHistory: (id: string, emptyWallet: boolean) => request<{ removed: number; child: Child }>(`/children/${id}/clear-history`, { body: { emptyWallet } }),

  behaviors: () => request<{ behaviors: Behavior[] }>("/behaviors"),
  addBehavior: (b: Omit<Behavior, "id" | "active" | "sort">) => request<{ behavior: Behavior }>("/behaviors", { body: b }),
  updateBehavior: (id: string, b: Partial<Behavior>) => request<{ behavior: Behavior }>(`/behaviors/${id}`, { method: "PATCH", body: b }),
  removeBehavior: (id: string) => request<{ ok: true }>(`/behaviors/${id}`, { method: "DELETE" }),

  rewards: () => request<{ rewards: Reward[] }>("/rewards"),
  addReward: (b: Partial<Reward>) => request<{ reward: Reward }>("/rewards", { body: b }),
  updateReward: (id: string, b: Partial<Reward>) => request<{ reward: Reward }>(`/rewards/${id}`, { method: "PATCH", body: b }),
  removeReward: (id: string) => request<{ ok: true }>(`/rewards/${id}`, { method: "DELETE" }),
  upload: (file: Blob) => request<{ key: string; url: string }>("/files", { raw: file }),

  redemptions: (status?: string) => request<{ redemptions: Redemption[] }>(`/redemptions${status ? `?status=${status}` : ""}`),
  deliver: (id: string) => request<{ ok: true }>(`/redemptions/${id}/deliver`, { body: {} }),
  cancelRedemption: (id: string) => request<{ ok: true }>(`/redemptions/${id}/cancel`, { body: {} }),

  claims: () => request<{ claims: Claim[] }>("/claims"),
  approveClaim: (id: string) => request<{ claim: Claim; delta: number; late: boolean; child: Child | null }>(`/claims/${id}/approve`, { body: {} }),
  refuseClaim: (id: string) => request<{ claim: Claim }>(`/claims/${id}/refuse`, { body: {} }),

  pot: () => request<{ pot: Pot | null }>("/pot"),
  createPot: (input: { title: string; emoji: string; targetPoints: number; teamBonus: number }) => request<{ pot: Pot }>("/pot", { body: input }),
  finishPot: (id: string) => request<{ ok: true }>(`/pot/${id}/done`, { body: {} }),
  cancelPot: (id: string) => request<{ refunded: { childId: string; points: number }[] }>(`/pot/${id}/cancel`, { body: {} }),

  kid: () => request<KidHome>("/kid"),
  giveToPot: (points: number) => request<{ given: number; pot: Pot | null; child: Child | null }>("/kid/pot", { body: { points } }),
  claimMission: (behaviorId: string) => request<{ missions: Mission[] }>("/kid/claims", { body: { behaviorId } }),
  cancelClaim: (id: string) => request<{ missions: Mission[] }>(`/kid/claims/${id}`, { method: "DELETE" }),
  buy: (rewardId: string) => request<{ child: Child }>(`/kid/buy/${rewardId}`, { body: {} }),
  chooseHero: (kind: Hero["kind"], name: string) => request<{ hero: Hero }>("/kid/hero", { body: { kind, name } }),
  heroFeed: () => request<{ hero: Hero }>("/kid/hero/feed", { body: {} }),
  heroSleep: () => request<{ hero: Hero }>("/kid/hero/sleep", { body: {} }),
  heroWake: () => request<{ hero: Hero }>("/kid/hero/wake", { body: {} }),
  heroWin: (rank: number) => request<{ hero: Hero }>("/kid/hero/win", { body: { rank } }),
  setTarget: (rewardId: string | null) => request<{ ok: true }>("/kid/target", { body: { rewardId } }),
};
