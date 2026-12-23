/** Chapitre 8, « La ville sous le sable » : Soleilune, ses savants et le nom du roi oublié. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_FLAME, ON_KING, ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_8: readonly Quest[] = [
  { id: "etoiles", chapter: 8, name: "La soupe des savants", coins: 55, xp: 150, steps: [
    { do: "talk", who: "zahra", lines: ["Soleilune est tout au nord du désert. Des savants y regardent les étoiles, jour et nuit.", "Porte-leur 4 blocs de sel. Ils sont si distraits qu'ils oublient toujours d'en acheter !"] },
    { do: "gather", id: "sel", count: 4 },
    { do: "go", place: "soleilune" },
    { do: "scene", id: "lune" },
    { do: "talk", who: "noor", takes: { sel: 4 }, lines: ["Du sel, enfin ! Depuis un mois, Idris met du sucre dans la soupe."], thanks: "Exactement ! Tu as une vraie tête d'astronome.", riddle: {
      cp: ["J'ai compté 30 étoiles, puis 12 de plus. Combien d'étoiles ?", ["32", "42", "52"], 1],
      ce1: ["Je dessine 8 constellations de 7 étoiles. Combien d'étoiles ?", ["54", "56", "63"], 1],
      college: ["La lumière met 1,3 seconde pour aller sur la lune. Combien de secondes pour l'aller et le retour ?", ["1,69", "2,6", "3,9"], 1] } },
  ] },
  { id: "fouilles", chapter: 8, name: "La pierre qui raconte", coins: 55, xp: 150, steps: [
    { do: "talk", who: "idris", lines: ["Sous nos pieds, il y a une ville entière ! Le sable l'a avalée, il y a très longtemps.", "Des pierres gravées racontent son histoire, dans les ruines du sud-est. Chasse 3 cactus piquants, puis rapporte-moi 4 pierres !"] },
    { do: "beat", id: "cactus", count: 3 },
    { do: "go", place: "ruines" },
    { do: "scene", id: "gravures" },
    { do: "gather", id: "pierre", count: 4 },
    { do: "talk", who: "idris", takes: { pierre: 4 }, lines: ["Voyons ces signes. Un soleil, une couronne, et cinq petites flammes. C'est l'histoire d'un roi !"], thanks: "Quel talent ! Tu comptes comme un vieux savant.", riddle: {
      cp: ["Je vois 5 flammes et 1 couronne sur chaque pierre. Combien de dessins sur 2 pierres ?", ["10", "12", "14"], 1],
      ce1: ["Cette pierre a 450 ans. L'autre a 300 ans de plus. Quel âge a l'autre ?", ["650 ans", "750 ans", "850 ans"], 1],
      college: ["Le soleil fait le tour du ciel, 360 degrés, en 24 heures. De combien de degrés tourne-t-il en 3 heures ?", ["30", "45", "60"], 1] } },
  ] },
  { id: "souvenir", chapter: 8, name: "Le nom oublié", coins: 55, xp: 160, steps: [
    { do: "talk", who: "noor", lines: ["Le mur du vieux temple est couvert de dessins, mais ils sont trop pâles pour qu'on les voie.", "Il faut un miroir qui attrape la lune ! Apporte-moi 3 pépites d'or, je vais les polir."] },
    { do: "gather", id: "or", count: 3 },
    { do: "talk", who: "noor", takes: { or: 3 }, lines: ["Comme elles brillent ! Aide-moi à bien placer le miroir."], thanks: "Parfait ! Cours au vieux temple, au sud-ouest. La lune se lève !", riddle: {
      cp: ["Il est 7 heures. La lune se lève dans 3 heures. Quelle heure sera-t-il ?", ["9 heures", "10 heures", "11 heures"], 1],
      ce1: ["La pleine lune revient tous les 29 jours. Combien de jours pour 2 pleines lunes ?", ["48", "58", "68"], 1],
      college: ["Deux angles d'un triangle mesurent 90 et 35 degrés. Combien mesure le troisième ?", ["45", "55", "65"], 1] } },
    { do: "go", place: "temple" },
    { do: "scene", id: "fresque" },
  ] },
  { id: "gardien", chapter: 8, name: "Le gardien de pierre", coins: 160, xp: 300, gift: "soleil", steps: [
    { do: "talk", who: "idris", lines: ["Le roi Aurèle ! Voilà son nom ! Il n'est pas méchant, il voudrait juste qu'on se souvienne de lui.", "Sa ville dort sous les dunes, juste au sud d'ici. Un gardien de pierre veille sur la porte. Va lui dire le nom de son roi !"] },
    { do: "go", place: "porte" },
    { do: "scene", id: "eveil" },
    { do: "boss", id: "gardien-pierre", place: "porte" },
    { do: "scene", id: "ville" },
    { do: "go", place: "soleilune" },
    { do: "scene", id: "soleil" },
  ] },
];

const FOLK = { idris: SEATS.left, noor: SEATS.right } as const;
export const SCENES_8 = {
  lune: { near: "soleilune", night: true, crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-58, 22, 50, 0, 4, 0], to: [-40, 14, 36, 0, 4, 0], secs: 6.5, who: "conteur", text: "À Soleilune, on dort le jour et on travaille la nuit, car la nuit, on voit mieux les étoiles." },
    { ...ON_LEFT, secs: 6, who: "idris", text: "Chut ! Je compte les étoiles. Quatre mille trois cent deux. Ah, zut. Je dois tout recommencer." },
    { ...ON_RIGHT, secs: 6, who: "noor", text: "Bonsoir ! Moi, c'est Noor, et lui, c'est Idris. Il recommence tous les soirs." },
  ] },
  gravures: { near: "ruines", hero: [0.4, 3.6], shots: [
    { from: [13, 5, 13, 0, 1.6, -4], to: [9, 3.6, 10, 0, 1.6, -4], secs: 6, who: "conteur", text: "Au milieu des ruines, de vieilles pierres sortaient du sable, comme les pages d'un livre." },
  ] },
  fresque: { near: "temple", night: true, hero: [0.4, 3.8], shots: [
    { from: [11, 4.4, 12, -2, 1.8, -4], to: [8, 3.2, 9, -2, 1.8, -4], secs: 6, who: "conteur", text: "La lune se posa sur le mur du temple, et les dessins se mirent à briller.", fx: "lune" },
    { from: [0.9, 2.6, -4.2, -4.9, 2.4, -11.1], to: [-0.8, 2.5, -6.2, -4.9, 2.6, -11.1], secs: 7, who: "conteur", text: "Il y a très longtemps, un roi nommé Aurèle alluma cinq Flammes : une pour chaque région." },
    { from: [-2.9, 1.8, -7.2, -5.7, 0.8, -10.4], to: [-1.1, 1.9, -8.6, -4.1, 0.8, -11.8], secs: 7, who: "conteur", text: "Tout le monde dansait autour. Mais, année après année, on oublia sa fête, puis son château, puis son nom." },
    { ...ON_KING, secs: 8, who: "conteur", text: "Alors le roi devint tout gris. Et une nuit, il reprit ses Flammes, pour que quelqu'un pense à lui." },
  ] },
  eveil: { near: "porte", hero: [0, 11], beast: ["gardien-pierre", 0, 0], shots: [
    { from: [6.4, 1, 7.6, 0, 1.8, 0], to: [4.8, 1.1, 6.2, 0, 2, 0], secs: 6, who: "conteur", text: "Le sable trembla. Un gros tas de pierres se leva, et il avait deux yeux.", fx: "sort" },
    { from: [-2, 2.6, 15.4, 0, 1.8, 0], to: [-1, 2.2, 14.4, 0, 1.8, 0], secs: 5.5, who: "conteur", text: "Quand il lève les poings, saute ! Et frappe avant qu'il ne se relève.", fx: "coup" },
  ] },
  ville: { near: "porte", hero: [0.4, 6], beast: ["gardien-pierre", 0, 0], spark: [0.2, 1.1, 3], shots: [
    { from: [4.6, 1.8, 7.6, 0, 1.6, 0], to: [3.6, 1.7, 6.8, 0, 1.6, 0], secs: 6, who: "conteur", text: "Le gardien s'arrêta net. Quelqu'un venait de dire le nom de son roi." },
    { from: [34, 13, 36, 0, 2, 0], to: [27, 9, 30, 0, 3, 0], secs: 8, who: "conteur", text: "Alors la terre gronda, et la ville sous le sable se réveilla.", fx: "ville" },
    { from: [2.4, 1.3, 7, 0.2, 1.1, 2.4], to: [1.8, 1.2, 6.2, 0.2, 1.1, 2.6], secs: 6, who: "conteur", text: "Dans ses grandes mains, il gardait une étincelle, depuis cent ans.", fx: "lueur" },
  ] },
  soleil: { near: "soleilune", crowd: FOLK, hero: [0.2, 3.9], flame: "soleilune", spark: [0.2, 1.35, 3], shots: [
    { ...ON_LEFT, secs: 6, who: "idris", text: "Cent ans sous le sable, et la ville est comme neuve ! Je crois que je vais pleurer.", fx: "lueur" },
    { ...ON_FLAME, secs: 6, who: "conteur", text: "La grande Flamme du Désert se ralluma, et les dunes devinrent toutes dorées.", fx: "on" },
    { ...ON_RIGHT, secs: 6.5, who: "noor", text: "Le roi Aurèle est là-haut, sur la montagne. Mais il y fait si froid que personne n'y monte seul." },
    { ...ON_LEFT, secs: 6.5, who: "idris", text: "À Fort-Caillou, les forgerons préparent une grande expédition. Va vite les aider !" },
    { ...ON_KING, secs: 6.5, who: "conteur", text: "Et sur la montagne, le roi leva la tête. Quelqu'un avait dit son nom." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
