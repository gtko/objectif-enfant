import type { Env } from "./env";
import { app } from "./app";
import { payInterest } from "./platform/interest";
import { payStreaks } from "./platform/streaks";
import { settleDue } from "./platform/weeks";

export default {
  fetch: app.fetch,
  /**
   * Cron horaire : valide les périodes arrivées à échéance (chaque soir ou chaque semaine, heure locale de chaque famille),
   * puis verse les intérêts et les bonus de série de la semaine aux familles qui les ont activés.
   */
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const now = Date.now();
    ctx.waitUntil(settleDue(env.DB, now).then(() => payInterest(env.DB, now)).then(() => payStreaks(env.DB, now)).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
