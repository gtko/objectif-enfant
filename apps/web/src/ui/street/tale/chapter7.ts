/** Chapitre 7, « La caravane perdue » : Oasis-des-Palmes, de puits en puits jusqu'au scorpion doré. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_CHILD, ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_7: readonly Quest[] = [
  { id: "desert", chapter: 7, name: "La route du désert", coins: 50, xp: 130, steps: [
    { do: "talk", who: "witch", lines: ["Le désert commence au nord, juste après Roseline. Là-bas, le soleil tape fort, et l'ombre est rare.", "Cueille 4 fleurs de nénuphar : posées sur la tête, elles gardent la fraîcheur. Tu seras très chic !"] },
    { do: "gather", id: "nenuphar", count: 4 },
    { do: "go", place: "oasis" },
    { do: "scene", id: "dunes" },
    { do: "talk", who: "zahra", takes: { nenuphar: 4 }, lines: ["Un chapeau en nénuphar ? C'est la première fois que je vois ça. J'adore !"], thanks: "Exact ! Viens boire à l'ombre, tu l'as bien mérité.", riddle: {
      cp: ["J'ai 15 gourdes. 6 sont vides. Combien sont pleines ?", ["8", "9", "10"], 1],
      ce1: ["Une autruche boit 9 seaux d'eau. Combien de seaux pour 4 autruches ?", ["32", "36", "40"], 1],
      college: ["Une gourde contient 75 centilitres. Combien de litres dans 12 gourdes ?", ["7,5 litres", "9 litres", "12 litres"], 1] } },
  ] },
  { id: "puits", chapter: 7, name: "De puits en puits", coins: 50, xp: 140, steps: [
    { do: "talk", who: "zahra", lines: ["Mon frère Tarek devait arriver il y a trois jours, avec sa caravane. Personne ne l'a vu.", "Une caravane va toujours de puits en puits. Emporte 6 dattes, et suis Roussette : elle a du flair !"] },
    { do: "gather", id: "datte", count: 6 },
    { do: "go", place: "puits", fox: true },
    { do: "scene", id: "traces" },
    { do: "beat", id: "crabe", count: 3 },
    { do: "go", place: "citerne", fox: true },
    { do: "go", place: "campement", fox: true },
    { do: "scene", id: "halte" },
    { do: "talk", who: "tarek", takes: { datte: 6 }, lines: ["Des dattes ! Mes autruches et moi, on n'a rien mangé depuis hier."], thanks: "Bravo ! Voilà une caravane bien nourrie.", riddle: {
      cp: ["J'ai 20 dattes. J'en donne 10 à mes autruches. Combien en reste-t-il ?", ["5", "10", "15"], 1],
      ce1: ["Je partage 36 dattes entre 4 autruches. Combien de dattes chacune ?", ["8", "9", "12"], 1],
      college: ["Ma caravane avance à 4 kilomètres par heure. Combien de temps pour faire 14 kilomètres ?", ["3 heures", "3 heures et demie", "4 heures"], 1] } },
  ] },
  { id: "clochettes", chapter: 7, name: "Les clochettes volées", coins: 50, xp: 140, steps: [
    { do: "talk", who: "tarek", lines: ["Mes autruches suivent le son de leurs clochettes d'or. Sans elles, elles restent plantées là, la tête dans le sable !", "Quelqu'un les a volées pendant la nuit. Fais fuir 2 momies étourdies, puis cueille 5 figues de cactus, pour consoler mes autruches."] },
    { do: "beat", id: "momie", count: 2 },
    { do: "gather", id: "cactus", count: 5 },
    { do: "talk", who: "tarek", takes: { cactus: 5 }, lines: ["Les momies n'ont rien vu ? Normal, elles ont des bandages sur les yeux ! Tiens, compte avec moi."], thanks: "C'est ça ! Il nous manque toutes ces clochettes.", riddle: {
      cp: ["J'ai 4 autruches. Chacune porte 2 clochettes. Combien de clochettes ?", ["6", "8", "10"], 1],
      ce1: ["J'ai 48 clochettes pour 6 autruches. Combien de clochettes chacune ?", ["6", "8", "9"], 1],
      college: ["Une clochette coûte 12 écus. Avec 25 pour cent de remise, quel est son prix ?", ["8 écus", "9 écus", "10 écus"], 1] } },
  ] },
  { id: "scorpion", chapter: 7, name: "Le scorpion doré", coins: 150, xp: 280, gift: "sables", steps: [
    { do: "talk", who: "tarek", lines: ["Regarde ces traces : huit pattes, et une queue qui traîne. C'est le scorpion doré !", "Il ramasse tout ce qui brille. Son nid est à l'ouest, dans les dunes. Attention à sa queue !"] },
    { do: "go", place: "nid" },
    { do: "scene", id: "brillant" },
    { do: "boss", id: "scorpion-dore", place: "nid" },
    { do: "scene", id: "tresor" },
    { do: "go", place: "oasis" },
    { do: "scene", id: "retour" },
  ] },
];

const FOLK = { zahra: SEATS.left, malik: SEATS.child } as const;
export const SCENES_7 = {
  dunes: { near: "oasis", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-10, 26, 150, 0, 4, 60], to: [-6, 20, 110, 0, 4, 30], secs: 6, who: "conteur", text: "Après le marais, plus une goutte d'eau. Rien que du sable, et encore du sable." },
    { from: [-52, 20, 46, 0, 3, 0], to: [-36, 13, 32, 0, 3, 0], secs: 6.5, who: "conteur", text: "Et au milieu des dunes, des palmiers, de l'ombre, et un puits bien frais : Oasis-des-Palmes." },
    { ...ON_LEFT, secs: 6.5, who: "zahra", text: "Bienvenue, voyageur ! Je suis Zahra. Ici, on offre à boire avant de poser des questions." },
    { ...ON_CHILD, secs: 5, who: "malik", text: "Tu n'as pas croisé mon oncle Tarek ? Il m'a promis un cerf-volant !" },
  ] },
  traces: { near: "puits", hero: [1.6, 3.4], shots: [
    { from: [-7, 4.6, 10, 0, 1.4, 0], to: [-4.6, 3.6, 8, 0, 1.4, 0], secs: 6.5, who: "conteur", text: "Le premier puits était à sec. Mais autour, dans le sable, il y avait des traces de pattes d'autruche." },
    { from: [-5, 1.6, 6.4, 1.6, 0.9, 3.4], to: [-3.6, 1.4, 6, 1.6, 0.9, 3.4], secs: 6, who: "conteur", text: "Et juste à côté, d'autres traces, bien plus grosses. Huit pattes, et une longue queue." },
  ] },
  halte: { near: "campement", crowd: { tarek: [-1.9, 1.6] }, hero: [0.6, -1.4], beast: ["autruche", 2.6, 3.4], shots: [
    { from: [-13, 5.4, 14, 0, 1.4, -4], to: [-9, 4, 10, 0, 1.6, -4], secs: 5.5, who: "conteur", text: "Derrière un vieux squelette de géant, une caravane était arrêtée." },
    { from: [-0.4, 1.6, -0.4, -1.9, 1.5, 1.6], to: [-0.7, 1.6, -0.1, -1.9, 1.5, 1.6], secs: 6.5, who: "tarek", text: "Enfin quelqu'un ! Je suis Tarek, et voici mes autruches. Elles refusent de faire un pas de plus." },
  ] },
  brillant: { near: "nid", hero: [0, 11], beast: ["scorpion-dore", 0, 0], shots: [
    { from: [6.4, 1.6, 7.4, 0, 1.1, 0], to: [4.6, 1.5, 6, 0, 1.2, 0], secs: 6, who: "conteur", text: "Le scorpion doré dormait sur un tas de clochettes, de pièces et de petites cuillères.", fx: "coup" },
    { from: [-2, 2.4, 15, 0, 1.2, 0], to: [-1, 2, 14, 0, 1.2, 0], secs: 5.5, who: "conteur", text: "Il fonce droit devant lui, la queue en l'air. Écarte-toi, puis frappe quand il est étourdi !", fx: "coup" },
  ] },
  tresor: { near: "nid", hero: [0.4, 5.6], beast: ["scorpion-dore", 0, 0], spark: [0.4, 0.8, 2.8], shots: [
    { from: [4.4, 1.8, 6.4, 0, 1, 0], to: [3.4, 1.6, 5.4, 0, 1, 0], secs: 6.5, who: "conteur", text: "Le scorpion baissa la queue, tout honteux. Il voulait seulement un peu de lumière, depuis que les Flammes étaient éteintes.", fx: "lueur" },
    { from: [5.6, 2.2, 7.4, 0, 1, 0], to: [6.4, 2.6, 8.4, 0, 1, 0], secs: 5.5, who: "conteur", text: "Alors il rendit tout ce qu'il avait pris. Tout, sauf une petite cuillère.", fx: "file" },
  ] },
  retour: { near: "oasis", crowd: { ...FOLK, tarek: SEATS.right }, hero: [0.2, 4.6], beast: ["autruche", 5.4, 5], shots: [
    { from: [12, 4.4, 14, 1, 1.4, 2], to: [9, 3.4, 11, 1, 1.4, 2], secs: 5.5, who: "conteur", text: "Et ding, ding, ding ! La caravane entra dans l'oasis, au son de ses clochettes." },
    { ...ON_CHILD, secs: 4.5, who: "malik", text: "Mon cerf-volant ! Oh, il a la forme d'un scorpion !" },
    { ...ON_LEFT, secs: 6, who: "zahra", text: "Prends cette tenue des sables, petit héros. Elle est légère comme le vent." },
    { ...ON_RIGHT, secs: 7, who: "tarek", text: "Si tu aimes les mystères, va à Soleilune. On dit que là-bas, le sable cache toute une ville." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
