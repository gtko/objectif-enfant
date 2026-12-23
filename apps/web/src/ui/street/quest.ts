/** Déroulé du jeu : livraisons, énigmes, chasses, récompenses. Règles pures : ni affichage, ni son. */
import { IDS, type SpeciesId, speciesOf } from "./bestiaire/species";
import type { Beaten } from "./late/book";
import type { Look } from "./kid/look";
import { NO_PICKS, type Picks } from "./late/stars";
import { CHATTER, HUNTS, type Level, type Mission, MISSIONS, type Npc, PROPS, type Riddle } from "./missions";
import type { Album, Bag } from "./recolte/bag";
import type { SkillId } from "./skills/skills";
import type { Slot } from "./shop";
import type { ToolId } from "./tools/tools";
import type { Camp } from "./tale/camp";
import { type Chore, ERRANDS, NEW_HUNT } from "./tale/chapters";
import { levelOf, XP } from "./tale/ranks";

export type Track = "tale" | "mission" | "hunt" | "tower" | "giant";
export interface Save {
  level: Level; coins: number;
  owned: readonly string[]; worn: Readonly<Partial<Record<Slot, string | undefined>>>; potions: number;
  /** Livraisons réussies depuis le début ; on recommence une tournée après la vingtième. need : un petit travail dehors avant de recevoir le colis. */
  mission: number; step: "ask" | "need" | "fetch" | "carry"; /** Une erreur a déjà été faite sur cette énigme. */ missed: boolean; /** Avancement du petit travail. */ chore: number;
  /** Chasses réussies, étape de la chasse en cours, monstres vaincus. */
  hunt: number; prey: "ask" | "fight" | "back"; kills: number;
  /** Ce que montrent la boussole et la flèche. */
  track: Track;
  /** Histoire : quête, étape de la quête, avancement de l'étape, erreur sur son énigme. */
  tale: number; stage: number; tally: number; slip: boolean;
  /** Expérience, sac, album des trouvailles, butin des bêtes. */
  xp: number; bag: Bag; album: Album; loots: Readonly<Record<string, number>>;
  /** Le héros au travail quand on ne joue pas. */
  camp: Camp;
  /** Étages gravis, bonus des étoiles, poussière d'étoile, coffres ouverts depuis le dernier objet rare. */
  tower: number; picks: Picks; dust: number; dry: number;
  /** Bêtes battues, espèce par espèce. */
  beaten: Beaten;
  /** Bêtes dorées battues ; dernière semaine où le géant a été vaincu. */
  golds: Beaten; giant: number;
  /** Technique choisie pour le bouton. */
  skill: SkillId | null;
  /** Apparence choisie par l'enfant ; `null` tant qu'il n'a pas créé son héros. */
  look: Look | null;
  /** Outils prêtés par la forge. */
  tools: readonly ToolId[];
  /** Villes découvertes. */
  seen: readonly string[];
}
export const FRESH: Save = {
  level: "cp", coins: 0, owned: [], worn: {}, potions: 0, mission: 0, step: "ask", missed: false, chore: 0, hunt: 0, prey: "ask", kills: 0, track: "tale",
  tale: 0, stage: 0, tally: 0, slip: false, xp: 0, bag: {}, album: {}, loots: {}, camp: { job: "recolte", since: 0, taps: 0, pep: 60, at: 0 }, seen: ["valdore"], tower: 0, picks: NO_PICKS, dust: 0, dry: 0, beaten: {}, golds: {}, giant: 0, skill: null, look: null, tools: [],
};
/** Écus d'une livraison : énigme trouvée du premier coup, ou après un essai. */
export const PAY = { first: 10, later: 6 } as const;

export type Act =
  | { do: "close" } | { do: "shop" } | { do: "hunt" } | { do: "need" } | { do: "answer"; rank: number }
  /** Histoire : phrase suivante, ou réponse à son énigme. */
  | { do: "more"; part: number } | { do: "solve"; rank: number };
export interface Choice { label: string; act: Act }
export interface Line { who: Npc; text: string; /** Question rappelée après une erreur, ou consigne. */ recall?: string; /** Phrase enregistrée. */ voice: string; /** La guide raconte à la place de l'habitant. */ teller?: "conteur"; choices: readonly Choice[] }
export type Turn = { save: Save; line: Line | null; /** Pour le son et l'affichage. */ event?: "right" | "wrong" | "shop" | "hunt" | "paid" | "quest" };

const rankOf = (save: Save): number => save.mission % MISSIONS.length;
export const missionOf = (save: Save): Mission => MISSIONS[rankOf(save)] as Mission;
export const errandOf = (save: Save): (typeof ERRANDS)[number] => ERRANDS[rankOf(save)] as (typeof ERRANDS)[number];
export const propOf = (save: Save): string => `it-${PROPS[rankOf(save)] ?? "loaf"}`;

export interface Hunt { beast: SpeciesId; count: number; reward: number; ask: string; voice: string; thanks: string; praise: string }
export const CHEER = "Belle chasse ! Les voyageurs peuvent dormir tranquilles. Voilà ta récompense.";
/** Les deux premières chasses sont écrites ; ensuite Gontran en trouve toujours une autre, à la force du héros. */
export function huntOf(save: Save): Hunt {
  const set = HUNTS[save.hunt], n = save.hunt + 1;
  if (set) return { ...set, voice: `h${n}-ask`, praise: `h${n}-thanks` };
  const level = levelOf(save.xp), prey = IDS.filter((id) => !speciesOf(id).animal && speciesOf(id).level <= level + 1 && speciesOf(id).level >= level - 3), beast = prey[(save.hunt * 5) % prey.length] ?? "slime", count = 2 + (save.hunt % 3);
  return { beast, count, reward: 15 + count * speciesOf(beast).coins * 2, ask: NEW_HUNT, voice: "hunt-new", thanks: CHEER, praise: "hunt-thanks" };
}

export const CLOSE: Choice = { label: "Continuer", act: { do: "close" } };
export const say = (who: Npc, text: string, voice: string, choices: readonly Choice[] = [CLOSE]): Line => ({ who, text, voice, choices });
/** Réponses tournées d'une énigme à l'autre : la bonne n'est pas toujours au milieu. */
export const answersOf = ([, answers]: Riddle, seed: number, act: "answer" | "solve"): Choice[] => answers.map((_, i) => (i + ((seed * 2 + 1) % 3)) % 3).map((rank) => ({ label: answers[rank] ?? "", act: { do: act, rank } }));

function hunter(save: Save): Turn {
  const hunt = huntOf(save), goal = `${hunt.count} × ${speciesOf(hunt.beast).name}`;
  if (save.prey === "back") return { event: "paid", save: { ...save, coins: save.coins + hunt.reward, hunt: save.hunt + 1, prey: "ask", kills: 0 }, line: say("hunter", hunt.thanks, hunt.praise) };
  if (save.prey === "fight") return { save: { ...save, track: "hunt" }, line: { ...say("hunter", CHATTER.hunter[0], "hunter-hello"), recall: goal } };
  return { save, line: { ...say("hunter", hunt.ask, hunt.voice, [{ label: "J'y vais !", act: { do: "hunt" } }, { label: "Plus tard", act: { do: "close" } }]), recall: goal } };
}
const need = (save: Save): Line => say(missionOf(save).from, errandOf(save).ask, `m${rankOf(save) + 1}-need`);
function parcel(save: Save, who: Npc): Turn | null {
  const mission = missionOf(save), n = rankOf(save) + 1, going: Save = { ...save, track: "mission" };
  if (who === mission.to && save.step === "carry") return { save: going, line: say(who, mission.riddles[save.level][0], `m${n}-${save.level}`, answersOf(mission.riddles[save.level], save.mission, "answer")) };
  if (who !== mission.from) return null;
  if (save.step === "ask") return { save: { ...going, step: "need", chore: 0 }, line: say(who, mission.ask, `m${n}-ask`, [{ label: "Continuer", act: { do: "need" } }]) };
  return { save: going, line: save.step === "need" ? need(save) : say(who, mission.ask, `m${n}-ask`) };
}

/** Parler à un habitant, en dehors de l'histoire. */
export function talk(save: Save, who: Npc): Turn {
  const first = who === "hunter" && (save.track === "hunt" || save.prey === "back") ? hunter(save) : parcel(save, who);
  if (first) return first;
  if (who === "hunter") return hunter(save);
  if (who === "mage") return { save, line: say(who, CHATTER.mage[0], "mage-hello", [{ label: "Voir la boutique", act: { do: "shop" } }, { label: "Au revoir", act: { do: "close" } }]) };
  return { save, line: say(who, CHATTER[who][0], `${who}-hello`) };
}

function answer(save: Save, rank: number): Turn {
  const { to, thanks, riddles } = missionOf(save), riddle = riddles[save.level], [question, , right] = riddle;
  if (rank !== right) return { event: "wrong", save: { ...save, missed: true }, line: { ...say(to, CHATTER[to][1], `${to}-again`, answersOf(riddle, save.mission, "answer")), recall: question } };
  return { event: "right", save: { ...save, coins: save.coins + (save.missed ? PAY.later : PAY.first), xp: save.xp + XP.parcel, mission: save.mission + 1, step: "ask", missed: false }, line: say(to, thanks, `m${rankOf(save) + 1}-thanks`) };
}
export function choose(save: Save, act: Act): Turn {
  switch (act.do) {
    case "answer": return answer(save, act.rank);
    case "need": return { save, line: need(save) };
    case "hunt": return { event: "hunt", save: { ...save, prey: "fight", kills: 0, track: "hunt" }, line: null };
    case "shop": return { event: "shop", save, line: null };
    default: return { save, line: null };
  }
}

/** Ce que le héros vient de réussir dehors. */
export type Deed = { do: "gather"; id: string; count: number } | { do: "beat"; id: SpeciesId; count: number } | { do: "fish"; count: number };
export const fitsChore = (chore: Chore, deed: Deed): boolean => chore.do === deed.do && (chore.do === "fish" || deed.do === "fish" || chore.id === deed.id);
/** Avancement d'un travail : ce qui est déjà dans le sac compte aussi. */
export const progressOf = (chore: Chore, done: number, bag: Bag): number => Math.min(chore.count, Math.max(done, chore.do === "gather" ? (bag[chore.id] ?? 0) : 0));
/** Le petit travail est fini : le colis est prêt. */
export function readyParcel(save: Save): Save {
  const { chore } = errandOf(save);
  return save.step === "need" && progressOf(chore, save.chore, save.bag) >= chore.count ? { ...save, step: "fetch" } : save;
}
export function deedDone(save: Save, deed: Deed): Save {
  const chore = save.step === "need" && fitsChore(errandOf(save).chore, deed) ? save.chore + deed.count : save.chore, hunt = huntOf(save);
  const kills = save.prey === "fight" && deed.do === "beat" && deed.id === hunt.beast ? save.kills + deed.count : save.kills;
  return readyParcel({ ...save, chore, kills, prey: save.prey === "fight" && kills >= hunt.count ? "back" : save.prey });
}
/** Enlève du sac, sans jamais descendre sous zéro. */
export const takeFrom = (bag: Bag, id: string, count: number): Bag => Object.fromEntries(Object.entries({ ...bag, [id]: Math.max(0, (bag[id] ?? 0) - count) }).filter(([, n]) => n > 0));
/** Prend le colis ; ce qui a été récolté pour l'obtenir est donné en échange. */
export function pickUp(save: Save): Save {
  if (save.step !== "fetch") return save;
  const { chore } = errandOf(save);
  return { ...save, step: "carry", bag: chore.do === "gather" ? takeFrom(save.bag, chore.id, chore.count) : save.bag };
}
