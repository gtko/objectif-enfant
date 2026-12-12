/** Mots du crédit automatique : l'heure de la validation (le soir ou dans la nuit) et les missions comptées toutes seules au bilan. */
import { settlesAtNight } from "@objectif-enfant/core";
import { capitalize, plural } from "./format";

/** « chaque soir à 21 h », ou « chaque nuit à 1 h » quand la validation tombe après minuit. */
export const settleWhen = (hour: number): string => `chaque ${settlesAtNight(hour) ? "nuit" : "soir"} à ${hour} h`;

/** Aide de la carte « Le rythme » au rythme d'un jour : les points sont versés tout seuls, à l'heure réglée. */
export function dailyHelp(hour: number, points: string): string {
  const night = settlesAtNight(hour) ? " C'est la journée de la veille qui se ferme : toute la soirée compte." : "";
  return `${capitalize(settleWhen(hour))}, les ${points} vont dans la cagnotte tout seuls, sans rien valider.${night} Tu peux aussi valider la journée plus tôt depuis l'onglet Enfants.`;
}

/** Ce que la tablette dit sous « Mes missions ». */
export const missionsHint = (auto: boolean): string =>
  auto ? "Coche ce que tu as fait : tes points seront comptés au bilan." : "Coche ce que tu as fait : papa ou maman valide avec toi ce soir.";

/** Ce que la tablette répond quand l'enfant coche une mission. */
export const tickedText = (auto: boolean): string =>
  auto ? "C'est noté ! Tes points seront comptés au bilan." : "C'est noté ! Papa ou maman valide avec toi ce soir.";

/** Ce que dit la tuile d'une mission cochée, pas encore comptée. */
export const waitingLabel = (auto: boolean): string => (auto ? "Coché ! Compté au bilan" : "En attente de papa ou maman");

/** Carte des missions cochées dans la fiche de l'enfant : son titre et ce qu'elle demande au parent. */
export function claimsWords(name: string, auto: boolean): { title: string; intro: string } {
  if (!auto) return { title: "À valider ensemble", intro: `${name} a coché ces missions sur sa tablette. Validez-les ensemble : c'est le moment des bravos !` };
  return { title: "Missions cochées", intro: `${name} a coché ces missions sur sa tablette. Elles seront comptées toutes seules au bilan : refuse seulement celles qui n'ont pas été faites.` };
}

/** « 2 missions à valider », ou « 2 missions cochées » quand elles se comptent toutes seules. */
export function claimsPillText(count: number, auto: boolean): string {
  return `${plural(count, "mission")} ${auto ? `cochée${count > 1 ? "s" : ""}` : "à valider"}`;
}

/** Explication du réglage des missions cochées dans la carte « La méthode ». */
export const autoClaimsHelp = (auto: boolean): string =>
  auto
    ? "Au bilan, ce que l'enfant a coché sur sa tablette et que tu n'as pas refusé est compté tout seul, sans dépasser le maximum."
    : "Ce que l'enfant coche sur sa tablette attend qu'un parent le valide avec lui.";
