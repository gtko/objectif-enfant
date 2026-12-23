/** L'histoire, chapitre par chapitre : des étapes à suivre dans l'ordre. Chaque phrase est enregistrée : en changer une demande de refaire sa voix. */
import type { SpeciesId } from "../bestiaire/species";
import type { Level, Npc, Riddle } from "../missions";
import { QUESTS_2 } from "./chapter2";
import { QUESTS_3 } from "./chapter3";
import { QUESTS_4 } from "./chapter4";
import { QUESTS_5 } from "./chapter5";
import { QUESTS_6 } from "./chapter6";
import { QUESTS_7 } from "./chapter7";
import { QUESTS_8 } from "./chapter8";
import { QUESTS_9 } from "./chapter9";
import { QUESTS_10 } from "./chapter10";
import type { SceneId } from "./scenes";

/** Ce qu'il faut faire sur le terrain. */
export type Chore =
  | { do: "gather"; id: string; count: number }
  | { do: "beat"; id: SpeciesId; count: number }
  | { do: "fish"; count: number };
export type Place = "flamme" | "taniere" | "port" | "moulin" | "pre" | "chenevert" | "souche" | "rocher" | "clairiere" | "lanterne" | "cabane" | "toile" | "pontbrume" | "pont" | "ilot" | "roseline" | "hutte" | "brumes" | "oasis" | "puits" | "citerne" | "campement" | "nid" | "soleilune" | "ruines" | "temple" | "porte" | "caillou" | "falaise" | "col" | "givre" | "antre" | "trone";
export interface Talk {
  do: "talk"; who: Npc; lines: readonly string[];
  /** Ce que l'habitant prend dans le sac. */
  takes?: Readonly<Record<string, number>>;
  riddle?: Readonly<Record<Level, Riddle>>; /** Dit après la bonne réponse. */ thanks?: string;
}
export type Step = Chore | Talk | { do: "go"; place: Place; /** Roussette montre le chemin. */ fox?: true } | { do: "scene"; id: SceneId } | { do: "boss"; id: string; /** Son repaire. */ place: Place };
export interface Quest { id: string; chapter: number; name: string; steps: readonly Step[]; coins: number; xp: number; /** Objet gagné. */ gift?: string }

export const CHAPTERS: readonly string[] = ["La nuit sans couleur", "Le moulin muet", "Les arbres qui chuchotent", "La nuit des lanternes", "Le pont englouti", "La sorcière qui soigne", "La caravane perdue", "La ville sous le sable", "Les forges froides", "Le réveil de Braise"];
const QUESTS_1: readonly Quest[] = [
  { id: "pain", chapter: 1, name: "La fête du pain", coins: 15, xp: 30, steps: [
    { do: "scene", id: "ouverture" },
    { do: "talk", who: "baker", lines: ["Bonjour, petit héros ! Ce soir, c'est la fête du pain.", "Il me faut 6 épis de blé pour la grande brioche. Ils poussent dans les champs, derrière la grande porte."] },
    { do: "gather", id: "ble", count: 6 },
    { do: "talk", who: "baker", takes: { ble: 6 }, lines: ["Quel beau blé, bien doré ! Voyons, aide-moi à compter."], thanks: "Parfait ! La brioche sera magnifique.", riddle: {
      cp: ["Il me faut 10 épis en tout. J'en ai 6. Combien m'en manque-t-il ?", ["3", "4", "5"], 1],
      ce1: ["Un pain demande 4 épis. Combien d'épis pour 5 pains ?", ["16", "20", "24"], 1],
      college: ["La brioche cuit 45 minutes. Je l'enfourne à 17 heures 30. À quelle heure est-elle prête ?", ["18 h 05", "18 h 15", "18 h 25"], 1] } },
  ] },
  { id: "fleurs", chapter: 1, name: "Des fleurs pour la place", coins: 20, xp: 35, steps: [
    { do: "talk", who: "gardener", lines: ["Pour la fête, je veux des marguerites partout. Rapporte-m'en 5 !", "Attention, des taupes casquées creusent des trous dans les champs. Fais-en fuir 3 !"] },
    { do: "gather", id: "marguerite", count: 5 },
    { do: "beat", id: "taupe", count: 3 },
    { do: "talk", who: "gardener", takes: { marguerite: 5 }, lines: ["Oh, qu'elles sont belles ! Et plus une seule taupe en vue !"], thanks: "C'est ça ! La place va sentir le printemps.", riddle: {
      cp: ["J'ai 5 marguerites et 5 tulipes. Combien de fleurs ?", ["9", "10", "11"], 1],
      ce1: ["Je fais 3 bouquets de 8 fleurs. Combien de fleurs en tout ?", ["21", "24", "27"], 1],
      college: ["Les trois cinquièmes de mes 40 fleurs sont blanches. Combien de fleurs blanches ?", ["16", "24", "30"], 1] } },
  ] },
  { id: "poisson", chapter: 1, name: "Le poisson de la fête", coins: 20, xp: 35, steps: [
    { do: "talk", who: "seller", lines: ["Il ne manque plus que le poisson ! Au lac, sur la route de l'ouest, ça mord bien.", "Attends que le flotteur plonge, puis compte sur ton boulier. Rapporte-moi 2 poissons !"] },
    { do: "fish", count: 2 },
    { do: "talk", who: "seller", lines: ["Bien joué, petit pêcheur ! Tout est prêt pour la fête.", "File devant la grande porte. On va allumer la Flamme !"] },
  ] },
  { id: "nuit", chapter: 1, name: "La nuit sans couleur", coins: 25, xp: 45, steps: [
    { do: "go", place: "flamme" },
    { do: "scene", id: "nuit" },
    { do: "talk", who: "hunter", lines: ["Sans la Flamme, la Grisaille rend les bêtes grincheuses.", "Des gelées bloquent la route. Chasse-en 4 ! Saute quand elles bondissent."] },
    { do: "beat", id: "slime", count: 4 },
    { do: "talk", who: "hunter", lines: ["Quel courage ! Regarde, les gelées ont retrouvé leurs couleurs.", "Mais contre plus gros qu'elles, il te faut une vraie lame. Va voir Aldric."] },
  ] },
  { id: "lame", chapter: 1, name: "Une vraie lame", coins: 20, xp: 50, gift: "brillelame", steps: [
    { do: "talk", who: "smith", lines: ["Une épée de héros ? Avec plaisir ! Mais mon feu est presque éteint.", "Rapporte-moi 5 bûches. La forêt de Chênevert est au sud-est, après le carrefour."] },
    { do: "gather", id: "bois", count: 5 },
    { do: "talk", who: "smith", takes: { bois: 5 }, lines: ["Du bon bois sec ! Le feu ronfle, et ta lame est presque prête."], thanks: "Juste ! Voici Brillelame. Prends-en bien soin.", riddle: {
      cp: ["Je frappe 8 coups, puis encore 8. Combien de coups ?", ["14", "16", "18"], 1],
      ce1: ["Une épée pèse 2 kilos. Combien pèsent 12 épées ?", ["22 kilos", "24 kilos", "26 kilos"], 1],
      college: ["Le fer fond à 1 538 degrés. Mon four est à 900 degrés. Combien de degrés manque-t-il ?", ["538", "638", "738"], 1] } },
  ] },
  { id: "sanglier", chapter: 1, name: "Le grand sanglier de mousse", coins: 60, xp: 120, steps: [
    { do: "talk", who: "hunter", lines: ["J'ai suivi des traces énormes, à l'est du carrefour.", "C'est le grand sanglier de mousse. Il a avalé une étincelle de la Flamme !"] },
    { do: "go", place: "taniere" },
    { do: "scene", id: "sanglier" },
    { do: "boss", id: "grand-sanglier", place: "taniere" },
    { do: "scene", id: "etincelle" },
    { do: "talk", who: "mage", lines: ["Une étincelle ! Elle est encore chaude. Vite, porte-la à la Flamme !"] },
    { do: "go", place: "flamme" },
    { do: "scene", id: "aube" },
  ] },
];
export const QUESTS: readonly Quest[] = [...QUESTS_1, ...QUESTS_2, ...QUESTS_3, ...QUESTS_4, ...QUESTS_5, ...QUESTS_6, ...QUESTS_7, ...QUESTS_8, ...QUESTS_9, ...QUESTS_10];

/** Avant chaque livraison, un petit travail dehors ; dans l'ordre des vingt missions. */
export const ERRANDS: readonly { chore: Chore; ask: string }[] = [
  { chore: { do: "gather", id: "ble", count: 3 }, ask: "Mais d'abord, il me manque 3 épis de blé pour finir la pâte." },
  { chore: { do: "beat", id: "taupe", count: 2 }, ask: "Mais d'abord, 2 taupes casquées embêtent mes pommiers. Fais-les fuir !" },
  { chore: { do: "gather", id: "bois", count: 3 }, ask: "Mais d'abord, il me faut 3 bûches pour rallumer ma forge." },
  { chore: { do: "beat", id: "slime", count: 2 }, ask: "Mais d'abord, il me faut de la gelée. Va donc chasser 2 gelées !" },
  { chore: { do: "gather", id: "marguerite", count: 4 }, ask: "Mais d'abord, cueille-moi 4 marguerites pour le bouquet." },
  { chore: { do: "beat", id: "guepe", count: 2 }, ask: "Mais d'abord, 2 grosses guêpes gardent la boîte aux lettres. Chasse-les !" },
  { chore: { do: "gather", id: "lin", count: 3 }, ask: "Mais d'abord, rapporte-moi 3 brins de lin pour finir le ruban." },
  { chore: { do: "beat", id: "epouvantail", count: 2 }, ask: "Mais d'abord, je manque de paille. Bats 2 épouvantails farceurs !" },
  { chore: { do: "gather", id: "myrtille", count: 3 }, ask: "Mais d'abord, je veux goûter ! Trouve-moi 3 myrtilles dans la forêt." },
  { chore: { do: "fish", count: 1 }, ask: "Mais d'abord, pêche un poisson pour mon chat !" },
  { chore: { do: "gather", id: "champignon", count: 3 }, ask: "Mais d'abord, trouve 3 champignons dans la forêt, pour la garniture." },
  { chore: { do: "beat", id: "boar", count: 1 }, ask: "Mais d'abord, montre-moi ta force : bats un sanglier de mousse." },
  { chore: { do: "gather", id: "lin", count: 4 }, ask: "Mais d'abord, il me faut 4 brins de lin pour les ourlets." },
  { chore: { do: "beat", id: "slime", count: 3 }, ask: "Mais d'abord, 3 gelées ont collé la serrure. Chasse-les !" },
  { chore: { do: "gather", id: "bois", count: 4 }, ask: "Mais d'abord, apporte-moi 4 bûches, mon feu baisse." },
  { chore: { do: "gather", id: "miel", count: 2 }, ask: "Mais d'abord, il me faut 2 rayons de miel pour adoucir la potion." },
  { chore: { do: "gather", id: "myrtille", count: 4 }, ask: "Mais d'abord, j'ai besoin de 4 myrtilles bien mûres." },
  { chore: { do: "gather", id: "marguerite", count: 5 }, ask: "Mais d'abord, cueille 5 marguerites pour décorer l'enveloppe." },
  { chore: { do: "beat", id: "lapin", count: 2 }, ask: "Mais d'abord, montre-moi que tu sais attraper 2 lapins !" },
  { chore: { do: "fish", count: 2 }, ask: "Mais d'abord, il faut 2 poissons pour le grand repas." },
];
export const NEW_HUNT = "J'ai une nouvelle chasse pour toi ! Regarde qui embête les voyageurs.";

/** Nom du fichier de voix d'une phrase. */
export const voiceOf = (quest: Quest, step: number, part: string | number): string => `${quest.id}-${step}-${part}`;
