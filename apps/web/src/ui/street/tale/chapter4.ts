/** Chapitre 4, « La nuit des lanternes » : Lanterne-les-Bois, Pipo perdu et la reine araignée. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_CHILD, ON_FLAME, ON_KING, ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_4: readonly Quest[] = [
  { id: "noir", chapter: 4, name: "Toutes les lumières éteintes", coins: 35, xp: 90, steps: [
    { do: "talk", who: "ranger", lines: ["Lanterne-les-Bois est dans le noir ! Le village est au sud-ouest, au bout de la route.", "Prends 5 bûches pour leur faire du feu, et cours aider Mamie Luciole !"] },
    { do: "gather", id: "bois", count: 5 },
    { do: "go", place: "lanterne" },
    { do: "scene", id: "noir" },
    { do: "talk", who: "mamie", takes: { bois: 5 }, lines: ["Merci pour le feu, mon petit. Pipo a vu une lueur dans le bois, il l'a suivie, et il n'est pas revenu."], thanks: "Oui, mon grand. Oh, pourvu qu'on le retrouve !", riddle: {
      cp: ["Pipo a 8 ans. Quel âge aura-t-il dans 5 ans ?", ["12 ans", "13 ans", "14 ans"], 1],
      ce1: ["J'ai 72 ans, et Pipo a 8 ans. Combien d'années de différence ?", ["62", "64", "66"], 1],
      college: ["J'ai 72 ans, et Pipo a 8 ans. Combien de fois son âge ai-je ?", ["8 fois", "9 fois", "10 fois"], 1] } },
  ] },
  { id: "lanternes", chapter: 4, name: "Cent lanternes", coins: 40, xp: 100, steps: [
    { do: "talk", who: "lampist", lines: ["Pour chercher Pipo dans ce noir, il nous faut cent lanternes. Cent, pas une de moins !", "Rapporte 6 rayons de miel pour la cire, et 4 gouttes de résine. Et chasse 3 feux follets : ils ont volé mes allumettes !"] },
    { do: "gather", id: "miel", count: 6 },
    { do: "gather", id: "resine", count: 4 },
    { do: "beat", id: "feufollet", count: 3 },
    { do: "talk", who: "lampist", takes: { miel: 6, resine: 4 }, lines: ["Mes allumettes ! Allez, au travail. Je coule la cire, et toi, tu comptes."], thanks: "Cent lanternes, tout juste ! Regarde comme elles brillent.", riddle: {
      cp: ["J'ai 60 lanternes. Il m'en faut 100. Combien en manque-t-il ?", ["30", "40", "50"], 1],
      ce1: ["Une lanterne a 4 vitres. Combien de vitres pour 100 lanternes ?", ["40", "104", "400"], 2],
      college: ["Il me faut 100 lanternes. J'en ai fini 35 pour cent, puis encore 40. Combien en reste-t-il à faire ?", ["25", "35", "60"], 0] } },
  ] },
  { id: "recherche", chapter: 4, name: "Sur les traces de Pipo", coins: 40, xp: 110, steps: [
    { do: "talk", who: "mamie", lines: ["Pipo joue souvent dans la vieille cabane, au nord-ouest du village. Va voir, mais prends une lanterne : la nuit est tombée."] },
    { do: "go", place: "cabane" },
    { do: "scene", id: "cabane" },
    { do: "beat", id: "araignee", count: 3 },
    { do: "talk", who: "lampist", lines: ["Des fils de soie, épais comme des cordes ? Alors, c'est elle. La reine araignée !"], thanks: "Tu gardes la tête froide, même dans le noir. Bravo !", riddle: {
      cp: ["Une araignée a 8 pattes. Combien de pattes ont 2 araignées ?", ["10", "16", "18"], 1],
      ce1: ["Une araignée a 8 pattes. Combien de pattes ont 9 araignées ?", ["63", "72", "81"], 1],
      college: ["Je coupe un fil de 60 mètres en morceaux de 75 centimètres. Combien de morceaux ?", ["45", "80", "125"], 1] } },
  ] },
  { id: "reine", chapter: 4, name: "La reine araignée", coins: 120, xp: 230, gift: "lucioles", steps: [
    { do: "talk", who: "mamie", lines: ["Tout le village marche derrière toi, avec les cent lanternes. Tu n'es pas tout seul.", "La grande toile est à l'ouest, au plus profond du bois. Ramène-moi mon Pipo !"] },
    { do: "go", place: "toile" },
    { do: "scene", id: "toile" },
    { do: "boss", id: "reine-araignee", place: "toile" },
    { do: "scene", id: "secret" },
    { do: "go", place: "lanterne" },
    { do: "scene", id: "lumieres" },
  ] },
];

const FOLK = { mamie: SEATS.left, lampist: SEATS.right } as const;
export const SCENES_4 = {
  noir: { near: "lanterne", night: true, crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-50, 20, 46, 0, 6, 0], to: [-32, 12, 30, 0, 6, 0], secs: 6.5, who: "conteur", text: "À Lanterne-les-Bois, les maisons poussent dans les arbres, et chaque soir, cent lumières s'allument." },
    { from: [12, 2, 12, 0, 4, 0], to: [9, 2, 9, 0, 5, 0], secs: 4.5, who: "conteur", text: "Mais ce soir-là, il n'y en avait plus une seule." },
    { ...ON_LEFT, secs: 5, who: "mamie", text: "Pipo ? Pipo, c'est toi ? Oh, non. Ce n'est pas mon Pipo." },
    { ...ON_RIGHT, secs: 5.5, who: "lampist", text: "Quelqu'un a volé toutes mes lanternes ! Et le petit a disparu en même temps." },
  ] },
  cabane: { near: "cabane", night: true, hero: [2.4, 2.4], spark: [0.6, 0.35, 0.8], shots: [
    { from: [8, 2.2, 9, -4, 3, 0], to: [5.4, 1.5, 6, 0, 1.4, 0], secs: 6.5, who: "conteur", text: "La vieille cabane était vide. Par terre, il ne restait qu'une petite lanterne, encore tiède.", fx: "lueur" },
    { from: [2.6, 0.9, 3.4, 0.6, 0.5, 0.8], to: [2.2, 0.8, 2.8, 0.6, 0.6, 0.8], secs: 5.5, who: "conteur", text: "Et de longs fils brillants partaient vers le fond du bois.", fx: "lueur" },
  ] },
  toile: { near: "toile", night: true, crowd: { pipo: [-4.2, 2.4] }, hero: [0, 11], beast: ["reine-araignee", 0, 0], shots: [
    { from: [-2.4, 1.1, 4.2, -4.2, 0.95, 2.4], to: [-2.6, 1.1, 4, -4.2, 0.95, 2.4], secs: 4.5, who: "pipo", text: "Au secours ! Je suis là ! C'est elle qui a pris toutes les lumières !" },
    { from: [5.6, 0.9, 6.6, 0, 1.3, 0], to: [3.6, 1, 5, 0, 1.4, 0], secs: 5, who: "conteur", text: "La reine araignée bondit de sa toile, une couronne sur la tête.", fx: "sort" },
    { from: [-2, 2.2, 15, 0, 1.2, 0], to: [-1, 1.9, 14, 0, 1.2, 0], secs: 4.5, who: "pipo", text: "Attention ! Elle lance des boules de soie ! Saute sur le côté !", fx: "coup" },
  ] },
  secret: { near: "toile", night: true, crowd: { pipo: [3.6, 2] }, hero: [-0.4, 5.4], beast: ["reine-araignee", 0, 0], spark: [0, 3.2, 0.6], shots: [
    { from: [1.6, 1.4, 6.8, 0, 1.1, 0], to: [1.3, 1.3, 5.6, 0, 1.1, 0], secs: 5.5, who: "conteur", text: "La reine replia ses huit pattes. La Grisaille avait quitté ses yeux." },
    { from: [1.6, 1.15, 1.1, 3.6, 0.95, 2], to: [1.9, 1.15, 1.2, 3.6, 0.95, 2], secs: 5.5, who: "pipo", text: "Elle voulait juste un peu de lumière. Dans son trou, il fait toujours noir, et elle a peur." },
    { from: [-4.4, 1.8, 6.4, 0, 1.8, 0], to: [-3, 1.8, 5, 0, 2.1, 0], secs: 6, who: "conteur", text: "Alors la reine rendit toutes les lanternes. Et au milieu, il y avait une étincelle.", fx: "lueur" },
  ] },
  lumieres: { near: "lanterne", night: true, crowd: { ...FOLK, pipo: SEATS.child }, hero: [0.2, 3.9], flame: "lanterne", spark: [0.2, 1.35, 3], shots: [
    { ...ON_LEFT, secs: 4, who: "mamie", text: "Pipo ! Mon petit Pipo ! Viens là que je te serre fort !", fx: "lueur" },
    { ...ON_CHILD, secs: 4.5, who: "pipo", text: "Mamie, j'ai une nouvelle amie ! Elle a huit pattes et une couronne !", fx: "lueur" },
    { ...ON_FLAME, secs: 5.5, who: "conteur", text: "La grande Flamme de la Forêt se ralluma, et elle chassa la Grisaille des bois.", fx: "on" },
    { from: [16, 3, 18, 0, 5, 0], to: [24, 6, 27, 0, 12, 0], secs: 7, who: "conteur", text: "Puis les cent lanternes s'envolèrent, et la nuit devint aussi belle qu'un matin de fête.", fx: "envol" },
    { ...ON_RIGHT, secs: 6.5, who: "lampist", text: "Le prochain village, c'est Pontbrume, dans le marais. Mais on raconte que son pont a coulé.", fx: "envol" },
    { ...ON_KING, secs: 6.5, who: "conteur", text: "Sur la montagne, quelqu'un regardait monter les lanternes. Il aurait bien aimé être invité." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
