/** Déroulé du jeu : livraisons, énigmes, chasses, récompenses. Règles pures : ni affichage, ni son. */
import { CHATTER, HUNTS, type Level, type Mission, MISSIONS, type Npc, PROPS } from "./missions";
import type { Slot } from "./shop";

export interface Save {
  level: Level; coins: number;
  owned: readonly string[]; worn: Readonly<Partial<Record<Slot, string | undefined>>>; potions: number;
  /** Livraisons réussies depuis le début ; on recommence une tournée après la vingtième. */
  mission: number; step: "ask" | "fetch" | "carry"; /** Une erreur a déjà été faite sur cette énigme. */ missed: boolean;
  /** Chasses réussies, étape de la chasse en cours, monstres vaincus. */
  hunt: number; prey: "ask" | "fight" | "back"; kills: number;
  /** Ce que montrent la boussole et la flèche. */
  track: "mission" | "hunt";
}
export const FRESH: Save = { level: "cp", coins: 0, owned: [], worn: {}, potions: 0, mission: 0, step: "ask", missed: false, hunt: 0, prey: "ask", kills: 0, track: "mission" };
/** Écus d'une livraison : énigme trouvée du premier coup, ou après un essai. */
export const PAY = { first: 10, later: 6 } as const;

export type Act = { do: "close" } | { do: "shop" } | { do: "hunt" } | { do: "answer"; rank: number };
export interface Choice { label: string; act: Act }
export interface Line { who: Npc; text: string; /** Question rappelée après une erreur. */ recall?: string; /** Phrase enregistrée. */ voice: string; choices: readonly Choice[] }
export type Turn = { save: Save; line: Line | null; /** Pour le son et l'affichage. */ event?: "right" | "wrong" | "shop" | "hunt" | "paid" };

const rankOf = (save: Save): number => save.mission % MISSIONS.length;
export const missionOf = (save: Save): Mission => MISSIONS[rankOf(save)] as Mission;
export const propOf = (save: Save): string => `it-${PROPS[rankOf(save)] ?? "loaf"}`;
export const huntOf = (save: Save): (typeof HUNTS)[number] => HUNTS[save.hunt % HUNTS.length] ?? HUNTS[0];

const CLOSE: Choice = { label: "Continuer", act: { do: "close" } };
const say = (who: Npc, text: string, voice: string, choices: readonly Choice[] = [CLOSE]): Line => ({ who, text, voice, choices });

/** Réponses tournées d'une mission à l'autre : la bonne n'est pas toujours au milieu. */
function answersOf(save: Save): Choice[] {
  const [, answers] = missionOf(save).riddles[save.level], turn = (save.mission * 2 + 1) % 3;
  return answers.map((_, i) => (i + turn) % 3).map((rank) => ({ label: answers[rank] ?? "", act: { do: "answer", rank } }));
}
function hunter(save: Save): Turn {
  const hunt = huntOf(save), n = (save.hunt % HUNTS.length) + 1;
  if (save.prey === "back") return { event: "paid", save: { ...save, coins: save.coins + hunt.reward, hunt: save.hunt + 1, prey: "ask", kills: 0, track: "mission" }, line: say("hunter", hunt.thanks, `h${n}-thanks`) };
  if (save.prey === "fight") return { save: { ...save, track: "hunt" }, line: say("hunter", CHATTER.hunter[0], "hunter-hello") };
  return { save, line: say("hunter", hunt.ask, `h${n}-ask`, [{ label: "J'y vais !", act: { do: "hunt" } }, { label: "Plus tard", act: { do: "close" } }]) };
}

/** Parler à un habitant. */
export function talk(save: Save, who: Npc): Turn {
  const mission = missionOf(save), n = rankOf(save) + 1;
  if (who === "hunter" && save.prey === "back") return hunter(save);
  if (who === mission.to && save.step === "carry") return { save: { ...save, track: "mission" }, line: say(who, mission.riddles[save.level][0], `m${n}-${save.level}`, answersOf(save)) };
  if (who === mission.from && !(who === "hunter" && save.track === "hunt")) return { save: { ...save, step: save.step === "ask" ? "fetch" : save.step, track: "mission" }, line: say(who, mission.ask, `m${n}-ask`) };
  if (who === "hunter") return hunter(save);
  if (who === "mage") return { save, line: say(who, CHATTER.mage[0], "mage-hello", [{ label: "Voir la boutique", act: { do: "shop" } }, { label: "Au revoir", act: { do: "close" } }]) };
  return { save, line: say(who, CHATTER[who][0], `${who}-hello`) };
}

function answer(save: Save, rank: number): Turn {
  const { to, thanks, riddles } = missionOf(save), [question, , right] = riddles[save.level];
  if (rank !== right) return { event: "wrong", save: { ...save, missed: true }, line: { ...say(to, CHATTER[to][1], `${to}-again`, answersOf(save)), recall: question } };
  return { event: "right", save: { ...save, coins: save.coins + (save.missed ? PAY.later : PAY.first), mission: save.mission + 1, step: "ask", missed: false }, line: say(to, thanks, `m${rankOf(save) + 1}-thanks`) };
}
export function choose(save: Save, act: Act): Turn {
  if (act.do === "answer") return answer(save, act.rank);
  if (act.do === "hunt") return { event: "hunt", save: { ...save, prey: "fight", kills: 0, track: "hunt" }, line: null };
  return { save, line: null, ...(act.do === "shop" ? { event: "shop" as const } : {}) };
}

export const pickUp = (save: Save): Save => (save.step === "fetch" ? { ...save, step: "carry" } : save);
/** Un monstre de moins ; au dernier, il faut retourner voir Gontran. */
export function beaten(save: Save): Save {
  if (save.prey !== "fight") return save;
  const kills = save.kills + 1;
  return { ...save, kills, prey: kills >= huntOf(save).count ? "back" : "fight" };
}
