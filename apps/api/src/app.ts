import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./env";
import { withNow } from "./auth-middleware";
import { authRoutes } from "./auth-routes";
import { familyRoutes } from "./family-routes";
import { childrenRoutes, eventRoutes } from "./children-routes";
import { behaviorRoutes } from "./behaviors-routes";
import { redemptionRoutes, rewardRoutes } from "./rewards-routes";
import { claimRoutes, kidClaimRoutes } from "./claims-routes";
import { kidPotRoutes, potRoutes } from "./pot-routes";
import { kidHeroRoutes } from "./hero-routes";
import { kidRoutes } from "./kid-routes";
import { fileRoutes } from "./files-routes";

export const app = new Hono<AppEnv>().basePath("/api");

// Jetons Bearer (pas de cookies) : on peut ouvrir le CORS à l'app Tauri et au web.
app.use("*", cors({ origin: "*", allowHeaders: ["Authorization", "Content-Type"], allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] }));
app.use("*", withNow);

app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", authRoutes);
app.route("/family", familyRoutes);
app.route("/children", childrenRoutes);
app.route("/events", eventRoutes);
app.route("/behaviors", behaviorRoutes);
app.route("/rewards", rewardRoutes);
app.route("/redemptions", redemptionRoutes);
app.route("/claims", claimRoutes);
app.route("/kid/claims", kidClaimRoutes);
app.route("/pot", potRoutes);
app.route("/kid/pot", kidPotRoutes);
app.route("/kid/hero", kidHeroRoutes);
app.route("/kid", kidRoutes);
app.route("/files", fileRoutes);

app.notFound((c) => c.json({ error: "Route inconnue" }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Erreur interne" }, 500);
});
