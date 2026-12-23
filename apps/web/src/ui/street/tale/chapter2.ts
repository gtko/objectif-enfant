/** Chapitre 2, « Le moulin muet » : Port-Mouette, sa meunière et le roi des gelées. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import type { Scene } from "./scenes";

export const QUESTS_2: readonly Quest[] = [
  { id: "mer", chapter: 2, name: "La route de la mer", coins: 25, xp: 60, steps: [
    { do: "talk", who: "baker", lines: ["Petit héros, mon sac de farine est vide ! Elle vient de Port-Mouette, et plus rien n'arrive.", "Suis la route de l'ouest, jusqu'à la mer. Et cueille 6 marguerites en chemin : les marins adorent leur tisane."] },
    { do: "gather", id: "marguerite", count: 6 },
    { do: "go", place: "port" },
    { do: "scene", id: "port" },
    { do: "talk", who: "captain", takes: { marguerite: 6 }, lines: ["Des marguerites pour notre tisane ? Tu as bon cœur, moussaillon !"], thanks: "Bien calculé ! Tu ferais un bon capitaine.", riddle: {
      cp: ["J'ai 7 marins sur le pont et 5 dans la cale. Combien de marins ?", ["11", "12", "13"], 1],
      ce1: ["Chaque bateau porte 4 voiles. J'ai 6 bateaux. Combien de voiles ?", ["20", "24", "28"], 1],
      college: ["Mon bateau avance de 18 kilomètres par heure. Quelle distance en 2 heures 30 ?", ["36 km", "45 km", "54 km"], 1] } },
  ] },
  { id: "meuniere", chapter: 2, name: "Le moulin ne chante plus", coins: 30, xp: 70, steps: [
    { do: "talk", who: "captain", lines: ["Mes bateaux attendent la farine, mais le moulin ne tourne plus. Il est au bord de la route, à l'est.", "Va voir Perrine, la meunière. Elle a besoin d'un héros !"] },
    { do: "talk", who: "miller", lines: ["Mes ailes ne tournent plus, et en plus, des épouvantails farceurs ont envahi mon champ !", "Fais-en fuir 4, et rapporte-moi 8 épis de blé. On fera un essai avec la petite meule."] },
    { do: "beat", id: "epouvantail", count: 4 },
    { do: "gather", id: "ble", count: 8 },
    { do: "talk", who: "miller", takes: { ble: 8 }, lines: ["Merci ! La petite meule marche encore, mais la grande est bloquée. C'est bizarre, ça colle !"], thanks: "Exact ! Tu comptes plus vite que ma meule.", riddle: {
      cp: ["J'avais 15 sacs de farine. J'en ai vendu 6. Combien en reste-t-il ?", ["8", "9", "10"], 1],
      ce1: ["Je range 30 sacs sur 5 étagères, autant sur chacune. Combien de sacs par étagère ?", ["5", "6", "7"], 1],
      college: ["80 kilos de blé donnent 60 kilos de farine. Quel pourcentage du blé devient de la farine ?", ["60 %", "75 %", "80 %"], 1] } },
  ] },
  { id: "ailes", chapter: 2, name: "Des ailes toutes neuves", coins: 30, xp: 70, steps: [
    { do: "talk", who: "miller", lines: ["Regarde là-haut : la toile de mes ailes est toute déchirée. Avec 6 brins de lin, je peux la recoudre.", "Mais de grosses guêpes ont fait leur nid près de la route. Chasse-en 4, sinon je ne monte pas !"] },
    { do: "gather", id: "lin", count: 6 },
    { do: "beat", id: "guepe", count: 4 },
    { do: "talk", who: "miller", takes: { lin: 6 }, lines: ["Du beau lin tout neuf ! Un point par-ci, un point par-là."], thanks: "Bravo ! Viens devant le moulin, on va essayer.", riddle: {
      cp: ["Mon moulin a 4 ailes. J'en ai recousu 3. Combien en reste-t-il à recoudre ?", ["1", "2", "3"], 0],
      ce1: ["Il faut 25 points de couture par aile. Combien pour les 4 ailes ?", ["75", "100", "125"], 1],
      college: ["Une aile est un rectangle de 9 mètres sur 2 mètres 50. Quelle est sa surface ?", ["11,5 m²", "22,5 m²", "23 m²"], 1] } },
    { do: "go", place: "moulin" },
    { do: "scene", id: "roue" },
  ] },
  { id: "appat", chapter: 2, name: "Un goûter pour un roi", coins: 30, xp: 80, steps: [
    { do: "talk", who: "miller", lines: ["Un roi tout gluant dans mon moulin ! Va prévenir le port. Nino, le petit mousse, connaît toutes les gelées de la prairie."] },
    { do: "talk", who: "nino", lines: ["Le roi des gelées ? Il est très gourmand ! Avec du miel, il sortira de sa cachette, c'est sûr.", "Rapporte 3 rayons de miel. Et pêche 3 poissons pour les marins : ils n'ont plus de pain, les pauvres !"] },
    { do: "gather", id: "miel", count: 3 },
    { do: "fish", count: 3 },
    { do: "talk", who: "nino", takes: { miel: 3 }, lines: ["Miam, ça sent bon ! Non, non, je ne goûte pas. Aide-moi plutôt à préparer le piège."], thanks: "Ouais ! T'es trop fort ! Le goûter du roi est prêt.", riddle: {
      cp: ["Je pose 5 gouttes de miel, puis 5, puis encore 5. Combien de gouttes ?", ["10", "15", "20"], 1],
      ce1: ["Le roi mange 3 gâteaux par heure. Combien de gâteaux en 7 heures ?", ["18", "21", "24"], 1],
      college: ["Une gelée devient 2 gelées chaque minute. Combien de gelées après 5 minutes ?", ["10", "25", "32"], 2] } },
  ] },
  { id: "roi", chapter: 2, name: "Le roi des gelées", coins: 80, xp: 160, gift: "marin", steps: [
    { do: "talk", who: "captain", lines: ["Nino a posé le goûter dans le grand pré, tout près du moulin. Le roi ne va pas tarder !", "Prends des forces, et courage, moussaillon. Tout le port est avec toi !"] },
    { do: "go", place: "pre" },
    { do: "scene", id: "gourmand" },
    { do: "boss", id: "roi-gelees", place: "pre" },
    { do: "scene", id: "ami" },
    { do: "talk", who: "miller", lines: ["Tu entends ? Mon moulin chante ! Merci, merci, petit héros !", "Porte vite cette étincelle à la grande Flamme, sur la place du port. J'arrive avec la farine !"] },
    { do: "go", place: "port" },
    { do: "scene", id: "phare" },
  ] },
];

const PORT = { captain: [-1.9, 2.6], nino: [-3.4, 3.8], miller: [2.3, 2.4] } as const;
export const SCENES_2 = {
  port: { near: "port", crowd: { captain: PORT.captain, nino: PORT.nino }, hero: [0.2, 5], shots: [
    { from: [84, 30, -34, 0, 3, 0], to: [54, 20, -14, -10, 3, 0], secs: 6, who: "conteur", text: "Au bout de la route, là où finit la prairie, il y avait un petit port tout bleu." },
    { from: [-86, 6, 26, -48, 2, 2], to: [-74, 4.5, 20, -46, 2, 2], secs: 5.5, who: "conteur", text: "Mais les bateaux restaient à quai, et personne ne chantait." },
    { from: [-1.2, 1.1, 4.6, -3.4, 0.95, 3.8], to: [-1.5, 1.1, 4.4, -3.4, 0.95, 3.8], secs: 3.5, who: "nino", text: "Capitaine, regarde ! Quelqu'un arrive !" },
    { from: [-0.4, 1.6, 0.8, -1.9, 1.5, 2.6], to: [-0.7, 1.6, 1.1, -1.9, 1.5, 2.6], secs: 6, who: "captain", text: "Bienvenue à Port-Mouette ! Je suis le capitaine Bourrasque. Tu tombes bien, moussaillon." },
  ] },
  roue: { near: "moulin", crowd: { miller: [-4.4, 3.2] }, hero: [-2.4, 4.6], beast: ["roi-gelees", -1, -3], shots: [
    { from: [-8, 1.9, 10, -5.3, 6.5, -9.7], to: [-7, 1.7, 8, -5.3, 8, -9.7], secs: 4.5, who: "miller", text: "Tout est prêt ! Allez, mes ailes, tournez !", fx: "ailes" },
    { from: [2, 1.6, 6, -4, 9, -7], to: [1, 1.5, 5, -4, 9.6, -7], secs: 6, who: "conteur", text: "Les ailes firent un tour. Un seul. Et puis, sprotch ! Tout s'arrêta.", fx: "coince" },
    { from: [1.8, 1.5, 6, -1.6, 1.7, -3], to: [1, 1.4, 4.4, -1.4, 1.7, -3], secs: 5.5, who: "conteur", text: "Une gelée énorme bondit hors du moulin, une couronne sur la tête !", fx: "sort" },
    { from: [-2.9, 1.6, 1.9, -4.4, 1.45, 3.2], to: [-3.1, 1.6, 2.1, -4.4, 1.45, 3.2], secs: 4.5, who: "miller", text: "Le roi des gelées ! C'est lui qui a mangé toute ma farine !" },
    { from: [-4, 2.4, 5, 0, 1.4, -5], to: [-3, 3, 4, 5, 1.4, -14], secs: 5, who: "conteur", text: "Et le roi s'enfuit vers le grand pré, en laissant un chemin tout collant.", fx: "file" },
  ] },
  gourmand: { near: "pre", crowd: { nino: [2, 10.6] }, hero: [0, 10.4], beast: ["roi-gelees", 0, 0], shots: [
    { from: [6, 1.2, 7, 0, 1.4, 0], to: [4, 1.3, 5.4, 0, 1.5, 0], secs: 4.6, who: "nino", text: "Regarde, il a senti le miel ! Qu'est-ce qu'il est gros !", fx: "sort" },
    { from: [-2, 2.2, 14.4, 0, 1.2, 0], to: [-1, 1.9, 13.4, 0, 1.2, 0], secs: 5, who: "nino", text: "Quand il s'aplatit, il va bondir. Saute, et tape quand il est étourdi !", fx: "coup" },
  ] },
  ami: { near: "pre", crowd: { nino: [3.6, 2] }, hero: [-0.4, 5], beast: ["roi-gelees", 0, 0], spark: [0, 3.1, 0.6], shots: [
    { from: [1.6, 1.5, 6.6, 0, 1.2, 0], to: [1.3, 1.4, 5.4, 0, 1.2, 0], secs: 5.5, who: "conteur", text: "La Grisaille s'envola. Et le roi des gelées fit un tout petit bruit : il pleurait." },
    { from: [1.6, 1.15, 1.1, 3.6, 0.95, 2], to: [1.9, 1.15, 1.2, 3.6, 0.95, 2], secs: 5, who: "nino", text: "Il n'est pas méchant ! Il avait faim, et il avait peur du noir." },
    { from: [-4, 1.8, 6, 0, 1.8, 0], to: [-2.8, 1.8, 4.8, 0, 2, 0], secs: 5.5, who: "conteur", text: "Alors, pour dire pardon, il rendit une étincelle, brillante et toute collante.", fx: "lueur" },
    { at: [-190.7, 71.7], from: [-8, 1.9, 10, -5.3, 7, -9.7], to: [-10, 3.4, 13, -5.3, 7.4, -9.7], secs: 5, who: "conteur", text: "Et là-bas, au bord de la route, les ailes du moulin se remirent à tourner.", fx: "ailes" },
  ] },
  phare: { near: "port", crowd: PORT, hero: [0.2, 3.9], flame: "mouette", spark: [0.2, 1.35, 3], shots: [
    { from: [4, 1.9, 6.4, -0.6, 1.3, 2.8], to: [3.2, 1.8, 6, -0.6, 1.3, 2.8], secs: 4.5, who: "captain", text: "À toi l'honneur, moussaillon ! Rallume notre Flamme !", fx: "lueur" },
    { from: [-4, 1.4, 6.4, 0, 2.4, 0], to: [-6, 2.6, 9, 0, 2.8, 0], secs: 5.5, who: "conteur", text: "Et la grande Flamme des Prairies se ralluma, belle comme un phare.", fx: "on" },
    { from: [60, 26, 30, 0, 3, 0], to: [96, 44, 52, 0, 3, 0], secs: 6, who: "conteur", text: "Des collines jusqu'à la mer, toutes les couleurs revinrent dans la prairie." },
    { from: [0.9, 1.6, 0.8, 2.3, 1.45, 2.4], to: [1.2, 1.6, 1.1, 2.3, 1.45, 2.4], secs: 4.5, who: "miller", text: "Et voilà la farine ! Ce soir, crêpes pour tout le monde !" },
    { from: [-0.4, 1.6, 0.8, -1.9, 1.5, 2.6], to: [-0.7, 1.6, 1.1, -1.9, 1.5, 2.6], secs: 7, who: "captain", text: "Mais la forêt de Chênevert est encore toute grise. On dit qu'un vieux chêne ne laisse plus entrer personne." },
    { at: [-32, -258], from: [4.5, 3.6, -7.5, 0, 2.4, 0], to: [2.2, 3.2, -5.6, 0, 1.4, 6], secs: 6.5, who: "conteur", text: "Et tout là-haut, sur la montagne, quelqu'un comptait les lumières. Une. Deux.", fx: "roi" },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
