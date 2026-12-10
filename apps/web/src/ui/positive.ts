/** Mots de la méthode positive : la période part de zéro, les règles oubliées coûtent un joker et jamais de points. */
import type { Behavior, Family, PointEvent, Week } from "../data/types";
import { capitalize, plural, rhythmWords } from "./format";

export type Jokers = NonNullable<Week["jokers"]>;
/** Jokers proposés par période dans Réglages (0 = une règle oubliée est seulement notée). */
export const JOKER_CHOICES = [0, 1, 2, 3, 5];

/** Une règle oubliée pendant une période positive : notée au journal sans point retiré. */
export const isJokerEvent = (e: Pick<PointEvent, "kind" | "delta">): boolean => e.kind === "penalty" && e.delta === 0;

/** Ce qu'affiche une ligne du journal : « +2 », « −1 », ou « −1 joker » / « noté » pour une règle oubliée en méthode positive. */
export function deltaLabel(e: Pick<PointEvent, "kind" | "delta">, jokers: number): string {
  if (isJokerEvent(e)) return jokers > 0 ? "−1 joker" : "noté";
  return `${e.delta > 0 ? "+" : ""}${e.delta}`;
}

/**
 * Message du parent après un appui : les points gagnés ou perdus, ou le joker que coûte une règle oubliée.
 * `who.jokers` est le compteur d'avant l'appui : on annonce ce qu'il reste après.
 */
export function tapText(label: string, e: Pick<PointEvent, "kind" | "delta">, who: { name: string; jokers: Jokers | null | undefined }): string {
  if (!isJokerEvent(e)) return `${label} · ${e.delta > 0 ? "+" : ""}${e.delta} pour ${who.name}`;
  const jokers = who.jokers;
  if (!jokers || jokers.total === 0) return `${label} · noté pour ${who.name}, aucun point retiré`;
  const left = Math.max(0, jokers.left - 1);
  return `${label} · un joker en moins pour ${who.name} (${left === 0 ? "il n'en reste plus" : `il en reste ${left}`})`;
}

/** Couleur d'une ligne du journal : verte, rouge, ou neutre pour une règle oubliée sans point retiré. */
export function deltaTone(e: Pick<PointEvent, "kind" | "delta">): "plus" | "minus" | "joker" {
  if (isJokerEvent(e)) return "joker";
  return e.delta < 0 ? "minus" : "plus";
}

/** Ce qu'une règle oubliée coûte pendant une période positive : écrit sur les tuiles et le bouton rapide des parents. */
export const ruleCost = (jokers: Jokers): string => (jokers.total > 0 ? "−1 joker" : "noté");

/** Encouragement de Pépite quand la période se gagne : jamais de reproche, même à zéro. */
export function positiveMood(score: number, max: number, period: string): { pose: "cheer" | "wave"; text: string } {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.8) return { pose: "cheer", text: `Super ${period}, continue !` };
  if (ratio >= 0.4) return { pose: "cheer", text: "Bien joué ! Encore quelques bonnes actions et c'est gagné." };
  if (score > 0) return { pose: "wave", text: "C'est bien parti ! Chaque bonne action te fait gagner des points." };
  return { pose: "wave", text: `Une nouvelle ${period} commence : à toi de jouer !` };
}

/** Le privilège en jeu, tel qu'on le dit à l'enfant. */
const privilegeWords = (privilege: string, daily: boolean): string => privilege.trim() || (daily ? "ton privilège du soir" : "ton privilège de la semaine");

/** Ce que la tablette dit des jokers : combien il en reste, et ce qu'ils protègent. */
export function jokerText(jokers: Jokers, privilege: string, daily: boolean): string {
  const prize = privilegeWords(privilege, daily);
  if (jokers.left === 0) {
    return daily
      ? `Plus de joker aujourd'hui : pas de « ${prize} » ce soir. Demain, tu repars avec tous tes jokers !`
      : `Plus de joker cette semaine : pas de « ${prize} » cette fois. La semaine prochaine, tu repars avec tous tes jokers !`;
  }
  const have = jokers.left === jokers.total ? `Tu as tes ${plural(jokers.total, "joker")}` : `Il te reste ${plural(jokers.left, "joker")}`;
  return `${have}. Garde-en au moins un pour « ${prize} ».`;
}

/** « Jokers : 2 / 3 » sur la fiche parent, ou null quand la période n'en a pas. */
export function jokerPill(jokers: Jokers | null | undefined): string | null {
  return jokers && jokers.total > 0 ? `Jokers : ${jokers.left} / ${jokers.total}` : null;
}

type MethodFamily = Pick<Family, "positive" | "jokers" | "jokerPrivilege" | "periodPoints" | "settleDays">;

/** Explication de la carte « La méthode » dans Réglages. */
export function methodHelp(f: MethodFamily): string {
  const { period, daily } = rhythmWords(f);
  if (!f.positive) {
    return `Chaque ${period} commence avec ${f.periodPoints} points : une règle oubliée en retire, une bonne action en rend. La méthode positive valorise plutôt les efforts : la ${period} part de zéro et ne fait que monter.`;
  }
  const start = `Chaque ${period} part de zéro : les bonnes actions et les missions cochées la font monter jusqu'à ${f.periodPoints} points, et plus rien ne les retire.`;
  const rule = f.jokers > 0
    ? ` Une règle oubliée coûte un joker sur ${f.jokers} ; tant qu'il en reste un, « ${privilegeWords(f.jokerPrivilege, daily).replace(/^ton /, "son ")} » est gardé.`
    : " Une règle oubliée est seulement notée dans le journal.";
  return `${start}${rule} Le changement s'applique à la prochaine ${period}.`;
}

/** Ce que disent les en-têtes de l'onglet Règles selon la méthode. */
export function ruleHints(f: MethodFamily): { rule: string; bonus: string } {
  const words = rhythmWords(f);
  if (!f.positive) return { rule: `Un appui = des points en moins pour la ${words.period}`, bonus: `Rendent des points, sans dépasser ${f.periodPoints} ${words.per}` };
  return {
    rule: f.jokers > 0 ? "Un appui = un joker en moins, jamais de point retiré" : "Un appui = un rappel noté, jamais de point retiré",
    bonus: `Font gagner les points de la ${words.period}, jusqu'à ${f.periodPoints} ${words.per}`,
  };
}

/**
 * En méthode positive la période se gagne : si les bonnes actions, faites une fois chacune, ne suffisent pas à la remplir,
 * on le dit au parent. null quand tout va bien ou en méthode classique.
 */
export function missionsAdvice(behaviors: readonly Pick<Behavior, "kind" | "active" | "points">[], f: MethodFamily): string | null {
  if (!f.positive) return null;
  const { period } = rhythmWords(f);
  const sum = behaviors.filter((b) => b.kind === "bonus" && b.active).reduce((total, b) => total + b.points, 0);
  if (sum >= f.periodPoints) return null;
  return `${capitalize(period)} à ${f.periodPoints} points, mais tes bonnes actions n'en rapportent que ${sum} si chacune est faite une fois : ajoute des missions concrètes ou augmente leurs points.`;
}

/** Les mots qui changent avec la méthode : on « garde » ses points en classique, on les « gagne » en positif. */
export function methodWords(f: MethodFamily): { kept: string; atBilan: string; setting: string; intro: string; unlocked: string; none: string } {
  const words = rhythmWords(f);
  if (!f.positive) {
    return {
      kept: "points gardés",
      atBilan: "points restants",
      setting: `Points donnés ${words.each.toLowerCase()}`,
      intro: `${words.each} il reçoit ${f.periodPoints} points. Chaque règle oubliée lui en retire.`,
      unlocked: `a ${f.periodPoints} points à garder`,
      none: "Aucun point perdu pour l'instant, bravo !",
    };
  }
  return {
    kept: "points gagnés",
    atBilan: "points gagnés",
    setting: `Points à gagner ${words.each.toLowerCase()}`,
    intro: `${words.each} il part de zéro et gagne jusqu'à ${f.periodPoints} points avec ses bonnes actions. Rien ne lui en retire.`,
    unlocked: `peut gagner jusqu'à ${f.periodPoints} points`,
    none: "Tes bonnes actions s'afficheront ici : à toi de jouer !",
  };
}
