/** Lance la technique choisie : coup, bulle, bond ou soin, puis le temps de repos. */
import type { Beast } from "../bestiaire/rules";
import { stepTo } from "../ground";
import { isBusy, orders, streetNow, tell } from "../link";
import type { Cast, State } from "../roster";
import { powerOf } from "../shop";
import { sfx } from "../voice";
import { SKILLS, skillOf } from "./skills";

/** Durée du bond, en secondes. */
export const DASH = 0.35;
/** Le bond, étalé sur plusieurs images ; les murs l'arrêtent. */
function dash(cast: Cast, state: State, dt: number): void {
  if (state.dash <= 0) return;
  const step = ((SKILLS.elan.dash ?? 0) / DASH) * Math.min(dt, state.dash), { runner } = state;
  state.dash -= dt;
  state.runner = { ...runner, at: stepTo(cast.town, runner.at, Math.sin(runner.heading) * step, Math.cos(runner.heading) * step) };
}
/** Rend les bêtes vaincues par la technique. `most` : cœurs que le héros peut avoir au plus. */
export function technique(cast: Cast, state: State, dt: number, most: number): Beast[] {
  const { runner } = state, hud = streetNow(), asked = orders.skill, id = skillOf(hud.save);
  orders.skill = false;
  state.wait = Math.max(0, state.wait - dt);
  state.guard = Math.max(0, state.guard - dt);
  dash(cast, state, dt);
  cast.burst.follow({ ...state.runner.at, y: runner.y }, runner.heading, dt);
  tell({ wait: Math.ceil(state.wait) });
  if (!asked || !id || state.wait > 0 || hud.place !== "wild" || isBusy(hud)) return [];
  const { rest, blow, guard = 0, heal = 0, dash: bound } = SKILLS[id];
  Object.assign(state, { wait: rest, guard, dash: bound ? DASH : 0 });
  cast.burst.start(id);
  tell({ wait: rest });
  if (heal) tell({ hearts: Math.max(hud.hearts, Math.min(most, hud.hearts + heal)) });
  if (!blow) { sfx("ecus", 0.5); return []; }
  cast.hero.once("Sword_Attack", 1.5);
  sfx("epee", 0.7);
  return cast.pack.hit(runner, powerOf(hud.save) * blow.times, blow.reach);
}
