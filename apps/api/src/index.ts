import type { Env } from "./env";
import { app } from "./app";
import { settleDue } from "./platform/weeks";

export default {
  fetch: app.fetch,
  /** Cron horaire : clôture les semaines arrivées à échéance (vendredi, heure locale de chaque famille). */
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(settleDue(env.DB, Date.now()).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
