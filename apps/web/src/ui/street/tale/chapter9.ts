/** Chapitre 9, « Les forges froides » : Fort-Caillou, la première monture et le géant enrhumé. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_KING, ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_9: readonly Quest[] = [
  { id: "forges", chapter: 9, name: "Le feu qui boude", coins: 60, xp: 170, steps: [
    { do: "go", place: "caillou" },
    { do: "scene", id: "froid" },
    { do: "talk", who: "berta", lines: ["Tous mes feux s'éteignent, et je dois équiper toute l'expédition !", "Il me faut 5 minerais de fer et 4 bûches. Mon marteau s'ennuie !"] },
    { do: "gather", id: "fer", count: 5 },
    { do: "gather", id: "bois", count: 4 },
    { do: "talk", who: "berta", takes: { fer: 5, bois: 4 }, lines: ["Du fer bien lourd et du bois bien sec. Aide-moi à préparer les bottes à crampons."], thanks: "Voilà du bon travail ! Des bottes pareilles, ça ne glisse jamais.", riddle: {
      cp: ["Chaque héros a 2 bottes. Combien de bottes pour 6 héros ?", ["10", "12", "14"], 1],
      ce1: ["Il faut 8 clous par botte. Combien de clous pour 9 bottes ?", ["63", "72", "81"], 1],
      college: ["Mon four gagne 35 degrés par minute. Combien de minutes pour gagner 420 degrés ?", ["10", "12", "14"], 1] } },
  ] },
  { id: "loups", chapter: 9, name: "La laine envolée", coins: 60, xp: 170, gift: "laine", steps: [
    { do: "talk", who: "anselme", lines: ["Moi, c'est Anselme, le berger. Ici, il fait si froid que même mes moutons claquent des dents.", "Des loups des neiges ont emporté ma laine. Fais-en fuir 3, puis cueille 4 edelweiss pour parfumer ton manteau !"] },
    { do: "beat", id: "loup", count: 3 },
    { do: "gather", id: "edelweiss", count: 4 },
    { do: "talk", who: "anselme", takes: { edelweiss: 4 }, lines: ["Tu as retrouvé ma laine ! Voyons si j'en ai assez pour ton manteau."], thanks: "Tout juste ! Avec ce manteau, la neige te paraîtra tiède.", riddle: {
      cp: ["J'ai 16 pelotes. J'en utilise 9. Combien en reste-t-il ?", ["6", "7", "8"], 1],
      ce1: ["Un mouton donne 4 pelotes. Combien de moutons pour 32 pelotes ?", ["6", "8", "9"], 1],
      college: ["Un manteau demande les trois quarts de mes 48 pelotes. Combien de pelotes ?", ["32", "36", "40"], 1] } },
  ] },
  { id: "bouquetin", chapter: 9, name: "Flocon", coins: 60, xp: 190, gift: "flocon", steps: [
    { do: "talk", who: "anselme", lines: ["Flocon, mon plus jeune bouquetin, s'est perdu près de la falaise, à l'est.", "Il adore les edelweiss. Prends-en 3, et approche-toi tout doucement."] },
    { do: "gather", id: "edelweiss", count: 3 },
    { do: "go", place: "falaise" },
    { do: "scene", id: "douceur" },
    { do: "talk", who: "anselme", takes: { edelweiss: 3 }, lines: ["Il t'a choisi ! Alors, il est à toi. Sur son dos, tu iras plus vite que le vent.", "Dehors, il te porte tout seul. Et si un monstre t'attaque, tu sautes à terre !"] },
  ] },
  { id: "geant", chapter: 9, name: "Le géant enrhumé", coins: 180, xp: 340, steps: [
    { do: "talk", who: "berta", lines: ["J'ai trouvé pourquoi mes feux s'éteignent ! Un géant de glace dort sur la route de Haut-Givre.", "Il a un énorme rhume. À chaque éternuement, pfiou, plus de feu ! Va lui parler, et couvre-toi bien !"] },
    { do: "go", place: "col" },
    { do: "scene", id: "rhume" },
    { do: "boss", id: "geant-glace", place: "col" },
    { do: "scene", id: "echarpe" },
    { do: "go", place: "caillou" },
    { do: "scene", id: "marteaux" },
  ] },
];

const FOLK = { berta: SEATS.left, anselme: SEATS.right } as const;
export const SCENES_9 = {
  froid: { near: "caillou", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-54, 26, 52, 0, 4, 0], to: [-38, 17, 38, 0, 4, 0], secs: 7, who: "conteur", text: "À Fort-Caillou, d'habitude, on entend chanter les marteaux. Ce jour-là, on n'entendait que le vent." },
    { ...ON_LEFT, secs: 6, who: "berta", text: "Allez, petit feu, un effort ! Oh, zut. Encore éteint." },
    { ...ON_RIGHT, secs: 5, who: "anselme", text: "Entre vite, petit héros ! Tu as les oreilles toutes bleues." },
  ] },
  douceur: { near: "falaise", hero: [0.2, 3.4], beast: ["flocon", 0, 0], shots: [
    { from: [12, 4.4, 11, 0, 1, 0], to: [7, 2.4, 7, 0, 1, 0], secs: 6, who: "conteur", text: "Près de la falaise, un petit bouquetin blanc tremblait, tout seul dans la neige." },
    { from: [3.4, 1.5, 3.6, 0, 1, 1], to: [2.8, 1.3, 3, 0, 1, 1], secs: 6.5, who: "conteur", text: "Le héros tendit une fleur. Flocon renifla, éternua, puis la croqua d'un coup." },
    { from: [-4, 1.4, 5.4, 0, 1, 1.4], to: [-6, 2.6, 8, 0, 1.2, 1.4], secs: 5.5, who: "conteur", text: "Et depuis ce jour, ces deux-là ne se quittent plus." },
  ] },
  rhume: { near: "col", hero: [0, 11], beast: ["geant-glace", 0, 0], shots: [
    { from: [6.8, 1, 8.4, 0, 2, 0], to: [5.2, 1.1, 7, 0, 2.2, 0], secs: 6.5, who: "conteur", text: "Au milieu du col, une montagne de glace ronflait. Et puis, atchoum ! Elle se réveilla.", fx: "sort" },
    { from: [-2, 2.8, 16, 0, 1.4, 0], to: [-1.4, 2.4, 15.4, 0, 1.4, 0], secs: 5.5, who: "conteur", text: "Quand il est enrhumé, un géant tape partout. Écarte-toi de ses poings, puis frappe !", fx: "coup" },
  ] },
  echarpe: { near: "col", hero: [0.4, 6.4], beast: ["geant-glace", 0, 0], shots: [
    { from: [5, 2, 8.4, 0, 2, 0], to: [4, 1.9, 7.4, 0, 2, 0], secs: 7, who: "conteur", text: "Le géant s'assit dans la neige et renifla. Personne ne lui avait jamais demandé s'il avait froid." },
    { from: [-6, 2.4, 8, 0, 2, 0], to: [-7.4, 3, 10, 0, 2, 0], secs: 6, who: "conteur", text: "Alors Anselme lui tricota une écharpe, longue comme trois maisons." },
    { from: [2, 3, 13, 0, 1.6, 0], to: [3, 4.4, 17, 0, 1.6, -4], secs: 5.5, who: "conteur", text: "Et le géant n'éternua plus jamais. Enfin, presque jamais.", fx: "fuite" },
  ] },
  marteaux: { near: "caillou", crowd: FOLK, hero: [0.2, 3.9], shots: [
    { ...ON_LEFT, secs: 5, who: "berta", text: "Écoute ça ! Tous mes feux ronflent, et tous les marteaux chantent !" },
    { ...ON_RIGHT, secs: 6.5, who: "anselme", text: "La route de Haut-Givre est ouverte. Là-haut, dans les igloos, une guide t'attend. Elle s'appelle Olga." },
    { ...ON_KING, secs: 7, who: "conteur", text: "Sur sa terrasse, le roi Aurèle vit une petite lumière monter vers lui. Et il eut un peu peur." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
