/** Dehors : coups donnés, coups reçus, chefs, récoltes et bord de l'eau. */
import { pad } from "../scene/game";
import { type Arena, type Beast, lifeOf, spawnBoss, traitsOf } from "./bestiaire/rules";
import { bossOf, speciesOf } from "./bestiaire/species";
import { floorAt } from "./ground";
import { stalks } from "./late/giant";
import { TREASURE } from "./late/golden";
import { summit } from "./late/summit";
import { DEPART, EYE } from "./hero";
import { isBusy, orders, store, streetNow, tell } from "./link";
import type { Save } from "./quest";
import { resourceOf } from "./recolte/catalogue";
import { visit } from "./late/visit";
import { climbs } from "./late/tower";
import { biomeAt } from "./region/land";
import type { Cast, State } from "./roster";
import { heartsOf, powerOf } from "./shop";
import { technique } from "./skills/technique";
import { defeat, isFull, reap } from "./tale/gains";
import { awayFrom, PLACES } from "./tale/places";
import { advance, stepNow } from "./tale/story";
import { toolFor } from "./tools/tools";
import { sfx } from "./voice";
import { castWay } from "./wild/shore";

/** Après trois chutes de suite, Mélusine donne deux cœurs de plus, jusqu'à la prochaine victoire. */
export const HELP = { falls: 3, hearts: 2 } as const;
export const courage = ({ falls }: Pick<State, "falls">, save: Save): number => heartsOf(save) + (falls >= HELP.falls ? HELP.hearts : 0);
/** À bout de forces, le héros se réveille dans la ville découverte la plus proche. */
export function rescue(cast: Cast, state: State): void {
  const { save } = streetNow(), at = cast.wilds.landing(cast.wilds.haven(save.seen, state.runner.at));
  cast.pack.summon(null);
  state.runner = { ...DEPART, at, y: floorAt(cast.town, at), heading: Math.PI };
  state.eye = { ...EYE, yaw: 0 };
  state.view = null;
  state.falls += 1;
  tell({ hearts: courage(state, save), foe: null, shout: state.falls >= HELP.falls ? "Mélusine te donne du courage : 2 cœurs de plus !" : "Tu es sonné ! Reprends des forces et retente ta chance" });
}
/** Le chef attend dans sa tanière tant que l'histoire le demande. */
function lair(cast: Cast, state: State, dt: number): void {
  if (visit(cast, state) || summit(cast, state, dt)) return;
  const step = stepNow(streetNow().save);
  if (state.won > 0 && (state.won -= dt) <= 0) { cast.pack.summon(null); store(advance(streetNow().save)); return; }
  if (state.won > 0) return;
  if (step?.do !== "boss") { cast.pack.summon(null); return; }
  const boss = bossOf(step.id), { x, z, r } = PLACES[step.place], near = awayFrom({ x, z }, state.runner.at) < 85, den: Arena = { x, z, r, boxes: cast.town.wide?.near({ x, z }) ?? [], floor: (p) => floorAt(cast.town, p) };
  cast.pack.summon(boss && near ? [spawnBoss(den, boss)] : null, den);
}
/** Le coup porte au milieu du geste, pas à l'appui. */
function swing(cast: Cast, state: State, dt: number): void {
  const before = state.swing, { pack, hero } = cast;
  state.swing -= dt;
  if (pad.hit && state.swing <= 0) { state.swing = 0.62; hero.once("Sword_Attack", 1.7); sfx("epee", 0.5); }
  if (before <= 0.38 || state.swing > 0.38) return;
  fell(state, pack.hit(state.runner, powerOf(streetNow().save)));
}
/** Ce que rapportent les bêtes vaincues, à l'épée ou par une technique. */
function fell(state: State, beasts: readonly Beast[]): void {
  for (const beast of beasts) {
    store(defeat(streetNow().save, beast, Math.floor(state.runner.at.x * 7 + beast.seed * 13 + beast.at.z)));
    if (beast.boss && !climbs(streetNow().save) && !stalks(streetNow().save)) state.won = 1.2;
    if (beast.boss) state.falls = 0;
    tell({ shout: beast.boss ? "Victoire !" : beast.gold ? `Une bête dorée ! +${traitsOf(beast).coins + TREASURE} écus` : `+${traitsOf(beast).coins} écus` });
  }
}
/** Vie de la bête que l'on combat : un chef tout proche, ou la dernière touchée. */
function foe(cast: Cast, state: State): void {
  const [beast] = cast.pack.beasts.filter((b) => b.mode !== "gone" && awayFrom(b.at, state.runner.at) < 20 && (b.boss ? true : b.sore < 5 && lifeOf(b) < 1)).sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || a.sore - b.sore);
  tell(beast ? { foe: lifeOf(beast), foeName: traitsOf(beast).boss?.name ?? speciesOf(beast.id).name } : { foe: null });
}
export function battle(cast: Cast, state: State, dt: number): void {
  const wild = streetNow().place === "wild";
  lair(cast, state, dt);
  fell(state, technique(cast, state, dt, courage(state, streetNow().save)));
  if (wild) swing(cast, state, dt);
  const { hurt, at } = cast.pack.step(state.runner, dt);
  if (!wild) return;
  state.runner = { ...state.runner, at };
  foe(cast, state);
  // On ne perd pas de cœur pendant qu'on pêche, qu'on lit ou qu'on range son sac.
  if (!hurt || state.guard > 0 || isBusy(streetNow())) return;
  const { hearts } = streetNow();
  cast.hero.once("Hit_Chest", 1.3);
  tell({ hearts: hearts - 1 });
  if (hearts <= 1) rescue(cast, state);
}

/** Plantes et rochers à portée de main. */
export function gathering(cast: Cast, state: State, dt: number): void {
  const beside = cast.harvest.step(state.runner.at, dt), { cut } = orders;
  tell({ beside: isBusy(streetNow()) ? null : beside });
  orders.cut = null;
  if (cut === null) return;
  const done = cast.harvest.cut(cut), tool = done && toolFor(done.id);
  cast.hero.once(tool ? "Sword_Attack" : "Interact", tool ? 1.3 : 1.8);
  if (!done?.got) return;
  const { save } = streetNow(), full = isFull(save);
  store(reap(save, done.id, done.got));
  tell({ shout: full ? "Ton sac est plein !" : `+${done.got} ${(done.got > 1 ? resourceOf(done.id)?.many : resourceOf(done.id)?.name.toLowerCase()) ?? ""}` });
}
/** Au bord de l'eau, on peut lancer sa ligne ; pendant la pêche, le héros tient sa canne. */
export function shoreline(cast: Cast, state: State, dt: number): void {
  const { fishing, place, shore } = streetNow(), { runner } = state, ground = cast.town.wide;
  state.look -= dt;
  if (fishing && ground) {
    if (shore) { state.runner = { ...runner, heading: state.cast, speed: 0 }; state.eye = { ...state.eye, yaw: state.cast + Math.PI + 0.45, tilt: 0.42 }; tell({ shore: null }); }
    cast.angler.show(orders.line, { x: runner.at.x, y: runner.y, z: runner.at.z, heading: state.cast, drop: runner.y - ground.water(runner.at) }, dt);
    return;
  }
  cast.angler.show(null, null, dt);
  if (state.look > 0) return;
  state.look = 0.3;
  const way = place === "wild" && ground ? castWay(ground, runner.at, runner.heading) : null;
  if (way !== null) state.cast = way;
  tell({ shore: way === null ? null : biomeAt(runner.at) });
}
