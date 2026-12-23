/** Chapitre 5, « Le pont englouti » : Pontbrume, son passeur et la grande grenouille. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_5: readonly Quest[] = [
  { id: "marais", chapter: 5, name: "La route du marais", coins: 40, xp: 110, steps: [
    { do: "talk", who: "lampist", lines: ["Pontbrume est à l'est, au bout de la route, là où le sol fait floc floc sous les pieds.", "Emporte 4 gouttes de résine. Leurs barques prennent l'eau, ça leur fera plaisir !"] },
    { do: "gather", id: "resine", count: 4 },
    { do: "go", place: "pontbrume" },
    { do: "scene", id: "brume" },
    { do: "talk", who: "keeper", takes: { resine: 4 }, lines: ["De la résine ! Avec ça, ma barque ne coulera plus. Merci, voyageur."], thanks: "Bien vu ! Reste donc un peu, on a besoin de toi.", riddle: {
      cp: ["Ma barque porte 6 personnes. Il y en a déjà 4. Combien peuvent encore monter ?", ["1", "2", "3"], 1],
      ce1: ["Ma barque porte 6 personnes. Combien de personnes en 5 voyages ?", ["24", "30", "36"], 1],
      college: ["Ma barque porte 6 personnes. Il y a 50 voyageurs. Combien de voyages faut-il ?", ["8", "9", "10"], 1] } },
  ] },
  { id: "filets", chapter: 5, name: "Les filets vides", coins: 40, xp: 110, steps: [
    { do: "talk", who: "ondine", lines: ["Les meilleurs poissons sont autour de l'îlot, de l'autre côté du pont. Mais le pont est au fond de l'eau !", "Pêche 4 poissons depuis la rive, pour le dîner du village. Et chasse 3 crapauds gonflés, ils sautent dans mes filets !"] },
    { do: "fish", count: 4 },
    { do: "beat", id: "crapaud", count: 3 },
    { do: "talk", who: "ondine", lines: ["Quelle belle pêche ! Ce soir, tout le monde mangera à sa faim."], thanks: "C'est ça ! Tu ferais une super pêcheuse, ou un super pêcheur.", riddle: {
      cp: ["J'ai 4 poissons dans un seau et 9 dans l'autre. Combien de poissons ?", ["12", "13", "14"], 1],
      ce1: ["Je partage 24 poissons entre 6 familles. Combien par famille ?", ["3", "4", "6"], 1],
      college: ["Mon filet mesure 8 mètres de long et 3 mètres 50 de large. Quelle est sa surface ?", ["11,5 m²", "24 m²", "28 m²"], 2] } },
  ] },
  { id: "planches", chapter: 5, name: "Un pont à réparer", coins: 45, xp: 120, steps: [
    { do: "talk", who: "keeper", lines: ["Ce pont, c'est mon grand-père qui l'a construit. On va le remonter, toi et moi !", "Il me faut 10 bûches pour les planches, et 6 roseaux pour tresser les cordes. Gare aux crocos boueux : fais-en fuir 2 !"] },
    { do: "gather", id: "bois", count: 10 },
    { do: "gather", id: "roseau", count: 6 },
    { do: "beat", id: "croco", count: 2 },
    { do: "talk", who: "keeper", takes: { bois: 10, roseau: 6 }, lines: ["Du bois solide, des roseaux bien souples. Mon grand-père serait fier !"], thanks: "Parfait ! Rejoins-moi au bord de l'eau, au sud du village.", riddle: {
      cp: ["Je pose 10 planches, puis encore 10, puis 8. Combien de planches ?", ["18", "28", "38"], 1],
      ce1: ["Chaque bûche donne 3 planches. Combien de planches avec 10 bûches ?", ["13", "30", "33"], 1],
      college: ["Le pont mesure 17 mètres 50. Une planche fait 50 centimètres de large. Combien de planches ?", ["30", "34", "35"], 2] } },
    { do: "go", place: "pont" },
    { do: "scene", id: "pont" },
  ] },
  { id: "grenouille", chapter: 5, name: "La grande grenouille", coins: 130, xp: 240, gift: "passeur", steps: [
    { do: "talk", who: "ondine", lines: ["C'est la grande grenouille ! Avant, elle chantait tous les soirs pour endormir le marais. Depuis la Grisaille, elle saute sur tout ce qui bouge.", "Cueille 5 fleurs de nénuphar, elle les adore. Et traverse le pont, si tu l'oses !"] },
    { do: "gather", id: "nenuphar", count: 5 },
    { do: "go", place: "ilot" },
    { do: "scene", id: "geante" },
    { do: "boss", id: "grande-grenouille", place: "ilot" },
    { do: "scene", id: "chanson" },
    { do: "go", place: "pontbrume" },
    { do: "scene", id: "berceuse" },
  ] },
];

const FOLK = { keeper: SEATS.left, ondine: SEATS.right } as const;
export const SCENES_5 = {
  brume: { near: "pontbrume", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-64, 22, 52, 0, 3, 0], to: [-42, 14, 36, 0, 3, 0], secs: 6, who: "conteur", text: "Après la forêt, la terre devient toute molle. C'est le marais des brumes." },
    { from: [11, 7, 42, 0, 0, 60], to: [7, 5, 46, 0, -0.5, 62], secs: 6.5, who: "conteur", text: "Au bout de Pontbrume, il y avait un grand pont. Il y avait, car une nuit, il avait coulé." },
    { ...ON_LEFT, secs: 6, who: "keeper", text: "Un voyageur ! Je suis Barnabé, le passeur. Enfin, je l'étais. Sans pont, plus personne ne passe." },
  ] },
  pont: { near: "pont", crowd: { keeper: [-2.4, 2.6], ondine: [2.6, 2.2] }, hero: [0.4, 1.2], beast: ["grande-grenouille", 0, 44], shots: [
    { from: [-1, 1.6, 0.9, -2.4, 1.5, 2.6], to: [-1.3, 1.6, 1.1, -2.4, 1.5, 2.6], secs: 5, who: "keeper", text: "Tout le monde tire sur la corde ! Un, deux, trois, oh hisse !" },
    { from: [15, 3.4, 8, 0, 0.6, 17], to: [13, 4.2, 6, 0, 1.4, 17], secs: 6.5, who: "conteur", text: "Le vieux pont craqua, grinça, et sortit tout doucement de l'eau.", fx: "pont" },
    { from: [4.2, 1.5, 0.8, 2.6, 1.25, 2.2], to: [3.9, 1.5, 0.6, 2.6, 1.25, 2.2], secs: 3.5, who: "ondine", text: "Il tient ! Barnabé, le pont tient !" },
    { from: [0.6, 2.6, 3, 0, 2, 40], to: [0.3, 3.4, 10, 0, 2, 44], secs: 6.5, who: "conteur", text: "Mais de l'autre côté, sur l'îlot, quelque chose d'énorme fit : croa.", fx: "sort" },
  ] },
  geante: { near: "ilot", hero: [0, -10.5], beast: ["grande-grenouille", 0, 0], shots: [
    { from: [5.4, 0.9, 6.4, 0, 1.4, 0], to: [3.8, 1, 5, 0, 1.6, 0], secs: 5.5, who: "conteur", text: "La grande grenouille gonfla ses joues, encore, et encore.", fx: "coup" },
    { from: [-2, 2.6, -15, 0, 1.4, 0], to: [-1, 2.2, -14, 0, 1.4, 0], secs: 5.5, who: "conteur", text: "Quand elle saute, tout l'îlot tremble. Il faut sauter en même temps qu'elle !", fx: "sort" },
  ] },
  chanson: { near: "ilot", hero: [0.6, 5.4], beast: ["grande-grenouille", 0, 0], shots: [
    { from: [3.8, 1.6, 7, 0, 1.4, 0], to: [2.8, 1.5, 5.6, 0, 1.4, 0], secs: 6, who: "conteur", text: "La Grisaille s'envola. La grenouille renifla les nénuphars, et les goba d'un coup." },
    { from: [-4.2, 1.2, 6.2, 0, 1.6, 0], to: [-5.4, 2, 7.6, 0, 1.8, 0], secs: 6.5, who: "conteur", text: "Puis elle ferma les yeux, et elle se mit à chanter. Si doucement que même les crocos l'écoutaient." },
  ] },
  berceuse: { near: "pontbrume", night: true, crowd: FOLK, hero: [0.2, 4.6], beast: ["grande-grenouille", 0, 62], shots: [
    { from: [18, 5, 34, 0, 2, 62], to: [12, 4, 38, 0, 2, 62], secs: 6, who: "conteur", text: "Ce soir-là, tout Pontbrume dansa sur le vieux pont, au son de la grenouille." },
    { ...ON_LEFT, secs: 6, who: "keeper", text: "Prends ma tenue de passeur. Partout où il y a de l'eau, tu trouveras ton chemin." },
    { ...ON_RIGHT, secs: 7.5, who: "ondine", text: "La grenouille n'arrête pas de regarder vers Roseline. Là-bas, une drôle de fumée violette monte dans le ciel !" },
    { from: [-30, 9, -8, 60, 14, -60], to: [-24, 12, -6, 80, 16, -76], secs: 6.5, who: "conteur", text: "À Roseline, on parlait tout bas d'une sorcière. Et on fermait bien les volets." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
