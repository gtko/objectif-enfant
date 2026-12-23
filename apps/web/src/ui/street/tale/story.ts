/** Le fil de l'histoire : quelle étape, quand elle est finie, ce qu'elle rapporte. Règles pures. */
import { CHATTER, type Npc } from "../missions";
import { answersOf, type Choice, CLOSE, type Deed, deedDone, fitsChore, type Line, progressOf, readyParcel, type Save, say, takeFrom, talk, type Turn, type Act, choose, errandOf } from "../quest";
import { lend, missingChore } from "../tools/tools";
import type { Spot } from "../ground";
import { TOWNS } from "../region/atlas";
import { biomeAt } from "../region/land";
import { giantOf } from "../late/giant";
import { goodOf } from "../shop";
import { awayFrom, PLACES } from "./places";
import { type Chore, type Quest, QUESTS, type Step, type Talk, voiceOf } from "./chapters";
import type { SceneId } from "./scenes";

/** Quête en cours ; `undefined` quand les chapitres écrits sont finis. */
export const questNow = (save: Save): Quest | undefined => QUESTS[save.tale];
export const stepNow = (save: Save): Step | undefined => questNow(save)?.steps[save.stage];
export const sceneNow = (save: Save): SceneId | null => { const step = stepNow(save); return step?.do === "scene" ? step.id : null; };

const NIGHT = QUESTS.findIndex((q) => q.id === "nuit");
/** Avant la cinématique de la nuit, tout est encore en couleurs. */
const isEarly = (save: Save): boolean => save.tale < NIGHT || (save.tale === NIGHT && save.stage <= 1);
const isDone = (save: Save, chapter: number): boolean => QUESTS.some((q) => q.chapter === chapter) && QUESTS.every((q, i) => q.chapter !== chapter || i < save.tale);
/** La grande Flamme de chaque région se rallume à la fin du chapitre de sa ville. */
const GREAT = TOWNS.filter((t) => t.level % 2 === 0);
/** Autour de Valdoré, les couleurs reviennent dès le premier chapitre. */
const HOME = 130;
/** Les Flammes éteintes, le monde perd ses couleurs ; chaque région les retrouve avec sa grande Flamme. */
export function isGloomy(save: Save, at: Spot): boolean {
  if (isEarly(save)) return false;
  const great = GREAT.find((t) => t.biome === biomeAt(at));
  return !isDone(save, 1) || (awayFrom(at, PLACES.flamme) > HOME && !(great && isDone(save, great.level)));
}
/** Grandes Flammes allumées : toutes avant la nuit, celles que le héros a rallumées ensuite. */
export const litFlames = (save: Save): readonly string[] | "all" => (isEarly(save) ? "all" : isDone(save, 1) ? ["valdore", ...GREAT.filter((t) => isDone(save, t.level)).map((t) => t.id)] : []);
/** Pipo reste introuvable jusqu'à ce que la reine araignée le rende. */
const FOUND = QUESTS.findIndex((q) => q.id === "reine") + 1;
export const lostChild = (save: Save): Npc | null => (save.tale < FOUND ? "pipo" : null);
/** La nuit des lanternes : dans la forêt, il fait noir dès que l'on cherche Pipo. */
const NIGHTFALL = QUESTS.findIndex((q) => q.id === "recherche");
export const isNight = (save: Save, at: Spot): boolean => save.tale >= NIGHTFALL && save.tale < FOUND && biomeAt(at) === "foret";
/** Une cinématique dans le fil de l'histoire, et si elle est déjà passée. */
interface Moment { quest: number; stage: number }
function momentOf(id: string, scene: SceneId): Moment {
  const quest = QUESTS.findIndex((q) => q.id === id);
  return { quest, stage: QUESTS[quest]?.steps.findIndex((s) => s.do === "scene" && s.id === scene) ?? 0 };
}
const isPast = (save: Save, { quest, stage }: Moment): boolean => save.tale > quest || (save.tale === quest && save.stage > stage);
/** Le moulin de Perrine est bloqué du début du chapitre 2 jusqu'au pardon du roi des gelées. */
const FREED = momentOf("roi", "ami");
export const sailsTurn = (save: Save): boolean => !isDone(save, 1) || isPast(save, FREED);

/** Le vieux pont reste au fond de l'eau jusqu'à ce que Barnabé et le héros le remontent. */
const RAISED = momentOf("planches", "pont");
export const bridgeStands = (save: Save): boolean => isPast(save, RAISED);
/** La ville du roi Aurèle dort sous le sable jusqu'à ce que son gardien entende le nom du roi. */
const AWOKEN = momentOf("gardien", "ville");
export const cityStands = (save: Save): boolean => isPast(save, AWOKEN);

/** La fresque du vieux temple brille depuis que Noor y a envoyé le clair de lune. */
const MOONLIT = momentOf("souvenir", "fresque");
export const frescoShines = (save: Save): boolean => isPast(save, MOONLIT);

/** Range un cadeau dans l'équipement et le met tout de suite. */
function reward(save: Save, { coins, xp, gift }: Quest): Save {
  const won = { ...save, coins: save.coins + coins, xp: save.xp + xp }, good = goodOf(gift);
  return good ? { ...won, owned: [...won.owned.filter((id) => id !== good.id), good.id], worn: { ...won.worn, [good.slot]: good.id } } : won;
}
/** Passe à l'étape suivante ; à la dernière, la quête est payée. */
export function advance(save: Save): Save {
  const quest = questNow(save);
  if (!quest) return save;
  const step: Save = { ...save, stage: save.stage + 1, tally: 0, slip: false };
  return step.stage < quest.steps.length ? ripen(step) : { ...reward(step, quest), tale: save.tale + 1, stage: 0 };
}
/** Un travail déjà fait, par exemple avec ce qui était dans le sac, ne se refait pas. */
export function ripen(save: Save): Save {
  const step = stepNow(save), ready = readyParcel(save);
  return step && isChore(step) && progressOf(step, save.tally, save.bag) >= step.count ? advance(ready) : ready;
}
export const isChore = (step: Step): step is Extract<Step, { count: number }> => step.do === "gather" || step.do === "beat" || step.do === "fish";
/** Une réussite compte partout : histoire, livraison et chasse. */
export function achieve(save: Save, deed: Deed): Save {
  const step = stepNow(save), done = deedDone(save, deed);
  return ripen(step && isChore(step) && fitsChore(step, deed) ? { ...done, tally: save.tally + deed.count } : done);
}

const more = (part: number): Choice => ({ label: "Continuer", act: { do: "more", part } });
const riddleOf = (save: Save, step: Talk): Line | null => step.riddle ? say(step.who, step.riddle[save.level][0], partOf(save, save.level), answersOf(step.riddle[save.level], save.tale, "solve")) : null;
const partOf = (save: Save, part: string | number): string => voiceOf(questNow(save) as Quest, save.stage, part);
/** Une phrase, puis la suivante, puis l'énigme ; enfin l'étape est finie. */
function speak(save: Save, step: Talk, part: number): Turn {
  const text = step.lines[part], going: Save = { ...save, track: "tale" };
  if (text !== undefined) return { save: going, line: say(step.who, text, partOf(save, part + 1), [more(part + 1)]) };
  return step.riddle ? { save: going, line: riddleOf(save, step) } : finish(going, step, null);
}
function finish(save: Save, step: Talk, line: Line | null): Turn {
  const bag = Object.entries(step.takes ?? {}).reduce((left, [id, n]) => takeFrom(left, id, n), save.bag), next = advance({ ...save, bag });
  return { save: next, line, ...(next.tale > save.tale ? { event: "quest" as const } : {}) };
}
/** Pendant un travail, celui qui l'a demandé le rappelle. */
function remind(save: Save, who: Npc): Turn | null {
  const step = stepNow(save), quest = questNow(save);
  if (save.track !== "tale" || !quest || !step || !isChore(step)) return null;
  const n = quest.steps.slice(0, save.stage).map((s) => s.do).lastIndexOf("talk"), asked = quest.steps[n];
  if (asked?.do !== "talk" || asked.who !== who) return null;
  const last = asked.lines.length;
  return { save, line: say(who, asked.lines[last - 1] ?? "", voiceOf(quest, n, last)) };
}
/** Le petit travail en cours, celui de l'histoire ou celui de la livraison. */
export function choreNow(save: Save): Chore | null {
  const step = save.track === "tale" ? stepNow(save) : null;
  if (step) return isChore(step) ? step : null;
  return (save.track === "tale" || save.track === "mission") && save.step === "need" ? errandOf(save).chore : null;
}
/** Parler à un habitant : l'histoire d'abord, si c'est elle que l'on suit ou s'il n'a rien d'autre à dire. */
export function meet(save: Save, who: Npc): Turn {
  const step = stepNow(save), mine = step?.do === "talk" && step.who === who ? step : null, wanted = missingChore(save, choreNow(save)), lent = wanted && lend(save, who, wanted);
  if (lent) return lent;
  if (mine && save.track === "tale") return speak(save, mine, 0);
  const told = remind(save, who) ?? talk(save, who);
  if (told.line?.voice === `${who}-hello`) { if (mine) return speak(save, mine, 0); const gift = lend(told.save, who, null); if (gift) return gift; }
  return { ...told, save: ripen(told.save) };
}
function solve(save: Save, step: Talk, rank: number): Turn {
  const [question, , right] = step.riddle?.[save.level] ?? ["", [], 0];
  if (rank !== right) return { event: "wrong", save: { ...save, slip: true }, line: { ...(riddleOf(save, step) as Line), text: CHATTER[step.who][1], voice: `${step.who}-again`, recall: question } };
  const line = step.thanks ? say(step.who, step.thanks, partOf(save, "thanks")) : null, end = finish(save, step, line);
  return { event: "right", ...end };
}
export function act(save: Save, what: Act): Turn {
  const step = stepNow(save);
  if (step?.do === "talk" && what.do === "more") return speak(save, step, what.part);
  if (step?.do === "talk" && what.do === "solve") return solve(save, step, what.rank);
  const turn = choose(save, what);
  return { ...turn, save: ripen(turn.save) };
}
/** Le suivi suivant de la boussole : histoire, livraisons, chasse, géant de la semaine s'il attend ; une fois l'histoire finie, la tour des nuages la remplace. */
export function nextTrack(save: Save): Save["track"] {
  if (save.track === "tale") return "mission";
  if (save.track === "mission") return "hunt";
  if (save.track === "hunt" && giantOf(save)) return "giant";
  if (save.track === "hunt" || save.track === "giant") return questNow(save) ? "tale" : "tower";
  return "mission";
}
