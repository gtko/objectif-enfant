/** Chapitre 3, « Les arbres qui chuchotent » : Chênevert, une renarde pour guide et le vieux chêne. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_3: readonly Quest[] = [
  { id: "pigeon", chapter: 3, name: "Le pigeon de Chênevert", coins: 30, xp: 80, steps: [
    { do: "talk", who: "hunter", lines: ["Un pigeon vient d'arriver de Chênevert. Il dit : au secours, la forêt parle !", "Le village est au sud-est, après le carrefour. Emporte 4 rayons de miel, les bûcherons en raffolent."] },
    { do: "gather", id: "miel", count: 4 },
    { do: "go", place: "chenevert" },
    { do: "scene", id: "bois" },
    { do: "talk", who: "woodman", takes: { miel: 4 }, lines: ["Du miel ! Ça, c'est gentil. Moi, c'est Gaspard, le chef des bûcherons."], thanks: "C'est ça ! Tu as l'œil, petit.", riddle: {
      cp: ["J'ai 20 bûches. J'en brûle 8. Combien en reste-t-il ?", ["11", "12", "13"], 1],
      ce1: ["Un tronc donne 6 planches. Combien de planches avec 7 troncs ?", ["36", "42", "48"], 1],
      college: ["Un chêne grandit de 30 centimètres par an. En combien d'années atteint-il 12 mètres ?", ["36 ans", "40 ans", "44 ans"], 1] } },
  ] },
  { id: "souches", chapter: 3, name: "Les souches qui marchent", coins: 35, xp: 90, steps: [
    { do: "talk", who: "woodman", lines: ["On n'ose plus entrer dans le bois. Les vieilles souches se lèvent, et elles nous courent après !", "Calme 3 vieilles souches et 3 champignons grognons. Et ramasse 8 bûches déjà tombées, pour nos cheminées."] },
    { do: "beat", id: "souche", count: 3 },
    { do: "beat", id: "champignon", count: 3 },
    { do: "gather", id: "bois", count: 8 },
    { do: "talk", who: "woodman", takes: { bois: 8 }, lines: ["Tu les as calmées sans les abîmer ? Alors là, chapeau !"], thanks: "Exactement ! Va voir Sylvette. Elle comprend les arbres mieux que moi.", riddle: {
      cp: ["Je fais des tas de 10 bûches. J'ai 40 bûches. Combien de tas ?", ["3", "4", "5"], 1],
      ce1: ["Pour chaque arbre coupé, j'en plante 2. J'en ai coupé 15. Combien d'arbres je plante ?", ["25", "30", "35"], 1],
      college: ["J'ai planté 120 arbres. Un quart n'a pas poussé. Combien d'arbres ont poussé ?", ["80", "90", "100"], 1] } },
  ] },
  { id: "renarde", chapter: 3, name: "Un guide tout roux", coins: 35, xp: 90, steps: [
    { do: "talk", who: "ranger", lines: ["Chut ! Écoute. Les arbres ne sont pas méchants : quelque chose leur fait mal.", "Roussette, ma renarde, sait où. Mais elle boude ! Apporte-lui 8 myrtilles et 5 champignons, et elle te guidera."] },
    { do: "gather", id: "myrtille", count: 8 },
    { do: "gather", id: "champignon", count: 5 },
    { do: "talk", who: "ranger", takes: { myrtille: 8, champignon: 5 }, lines: ["Quel festin ! Roussette, viens voir qui t'apporte à manger."], thanks: "Bien vu ! Oh, la voilà. Ne bouge plus.", riddle: {
      cp: ["Roussette mange 3 myrtilles, puis 4, puis 2. Combien de myrtilles en tout ?", ["8", "9", "10"], 1],
      ce1: ["Je partage 36 myrtilles entre 4 renardeaux. Combien chacun ?", ["8", "9", "10"], 1],
      college: ["Roussette court 12 mètres par seconde. Quelle distance en une minute ?", ["120 m", "720 m", "1 200 m"], 1] } },
    { do: "scene", id: "renarde" },
  ] },
  { id: "piste", chapter: 3, name: "La piste de Roussette", coins: 40, xp: 100, steps: [
    { do: "talk", who: "ranger", lines: ["Suis Roussette dans le bois. Si tu es trop loin, elle s'arrête et elle t'attend."] },
    { do: "go", place: "souche", fox: true },
    { do: "go", place: "rocher", fox: true },
    { do: "scene", id: "murmure" },
    { do: "gather", id: "resine", count: 4 },
    { do: "talk", who: "ranger", takes: { resine: 4 }, lines: ["Une hache, plantée dans son pied ? Pauvre vieux chêne ! Avec ta résine, je lui prépare un baume."], thanks: "Parfait, le baume est réussi. Il sent bon le sapin.", riddle: {
      cp: ["Mon baume doit reposer 12 minutes. 9 minutes ont passé. Combien de minutes encore ?", ["2", "3", "4"], 1],
      ce1: ["Un pot de baume demande 3 gouttes de résine. Combien de gouttes pour 8 pots ?", ["21", "24", "27"], 1],
      college: ["Je mélange 2 gouttes de résine avec 5 gouttes d'eau. Combien de gouttes d'eau pour 8 gouttes de résine ?", ["10", "16", "20"], 2] } },
  ] },
  { id: "chene", chapter: 3, name: "Le vieux chêne grognon", coins: 100, xp: 200, gift: "renardeau", steps: [
    { do: "talk", who: "ranger", lines: ["Le vieux chêne a si mal qu'il ne reconnaît plus personne. Il faudra d'abord le calmer.", "Roussette va te conduire à sa clairière. Méfie-toi de ses grosses branches !"] },
    { do: "go", place: "clairiere", fox: true },
    { do: "scene", id: "colere" },
    { do: "boss", id: "vieux-chene", place: "clairiere" },
    { do: "scene", id: "hache" },
    { do: "talk", who: "woodman", lines: ["Plus jamais je ne couperai un arbre sans lui dire merci. Et demain, je plante cent glands !", "Viens au village, petit héros. Sylvette a préparé sa soupe de champignons."] },
    { do: "scene", id: "veillee" },
  ] },
];

const FOLK = { woodman: SEATS.left, ranger: SEATS.right } as const;
export const SCENES_3 = {
  bois: { near: "chenevert", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-74, 30, 62, 0, 4, 0], to: [-46, 19, 38, 0, 4, 0], secs: 6, who: "conteur", text: "Au cœur de la forêt vivait Chênevert, le village des bûcherons." },
    { from: [13, 2, 13, 0, 2, 0], to: [9, 2, 10, 0, 2, 0], secs: 5, who: "conteur", text: "Mais les haches étaient rangées, et toutes les portes bien fermées." },
    { ...ON_LEFT, secs: 5.5, who: "woodman", text: "Un visiteur ? Entre vite, petit ! Cette nuit, les arbres ont encore parlé." },
    { ...ON_RIGHT, secs: 4, who: "ranger", text: "Ils ne parlent pas, Gaspard. Ils pleurent." },
  ] },
  renarde: { near: "chenevert", crowd: { ranger: [-1.4, 4.2] }, hero: [0.6, 5.2], beast: ["renard", 2, 3], shots: [
    { from: [3.8, 0.7, 5.2, 2, 0.45, 3], to: [3.3, 0.7, 4.8, 2, 0.45, 3], secs: 5.5, who: "conteur", text: "Une petite renarde sortit de derrière le puits, et renifla les myrtilles." },
    { from: [0.1, 1.6, 2.6, -1.4, 1.45, 4.2], to: [-0.1, 1.6, 2.8, -1.4, 1.45, 4.2], secs: 5, who: "ranger", text: "Regarde sa queue : elle t'aime bien ! Allez, Roussette, montre-lui le chemin !" },
    { from: [0.4, 1.5, 7, 2.6, 0.6, 0], to: [1, 1.8, 6.4, 6, 0.6, -9], secs: 5, who: "conteur", text: "Et la renarde fila comme une flèche, toute rousse entre les maisons.", fx: "file" },
  ] },
  murmure: { near: "rocher", hero: [0, 2], beast: ["vieux-chene", 6, -50], shots: [
    { from: [6, 1.5, 9, 0, 1.4, 2], to: [4, 1.3, 7, 0, 1.4, 2], secs: 5.5, who: "conteur", text: "Au milieu du bois, Roussette s'arrêta. Et le vent se mit à parler." },
    { from: [-2, 1, 4, 0, 6, -12], to: [-1, 1, 3, 0, 9, -12], secs: 5, who: "conteur", text: "« J'ai mal. J'ai si mal », disait le vent." },
    { at: [76, 225], from: [9, 2, 12, 0, 1.6, 0], to: [5.5, 1.4, 7.5, 0, 1.4, 0], secs: 7, who: "conteur", text: "Ce n'était pas le vent. C'était le vieux chêne, et quelqu'un avait oublié une hache dans son pied." },
  ] },
  colere: { near: "clairiere", crowd: { ranger: [2.2, 11.6] }, hero: [0, 11], beast: ["vieux-chene", 0, 0], shots: [
    { from: [5.4, 1, 6.6, 0, 1.8, 0], to: [3.6, 1.2, 5.2, 0, 2, 0], secs: 5, who: "conteur", text: "Le vieux chêne ouvrit les yeux. Il n'aimait pas du tout les visites." },
    { from: [-2, 2.2, 15, 0, 1.4, 0], to: [-1, 1.9, 14, 0, 1.4, 0], secs: 5, who: "ranger", text: "Quand il lève les bras, recule ! Et frappe quand il se repose.", fx: "coup" },
  ] },
  hache: { near: "clairiere", crowd: { woodman: [2.9, 3.2], ranger: [-2.9, 3.2] }, hero: [0, 5.6], beast: ["vieux-chene", 0, 0], shots: [
    { from: [-5, 1.6, 6, 0, 1.4, 0], to: [-4, 1.5, 5, 0, 1.4, 0], secs: 6.5, who: "conteur", text: "Le grand arbre s'arrêta. Tout doucement, Sylvette retira la hache et posa le baume." },
    { from: [1.2, 1.6, 1.9, 2.9, 1.5, 3.2], to: [1.4, 1.6, 2.1, 2.9, 1.5, 3.2], secs: 5, who: "woodman", text: "C'était ma hache. Pardon, vieux chêne. Pardon pour tout." },
    { from: [0.6, 1.2, 7.4, 0, 2, 0], to: [0.4, 1.4, 6.2, 0, 2.4, 0], secs: 5.5, who: "conteur", text: "Alors le chêne sourit, et il laissa tomber un gland dans la main du héros." },
  ] },
  veillee: { near: "chenevert", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [4.4, 1.9, 7.4, 0, 1.3, 3], to: [3, 1.8, 7.8, 0, 1.3, 3], secs: 3.6, who: "woodman", text: "Pour notre héros, l'ami des arbres, hip hip hip, hourra !" },
    { ...ON_RIGHT, secs: 5, who: "ranger", text: "Roussette veut rester avec toi. Prends bien soin d'elle !" },
    { at: [60, 430], night: true, from: [40, 16, 34, 0, 5, 0], to: [28, 11, 24, 0, 5, 0], secs: 6.5, who: "conteur", text: "Mais au même moment, à Lanterne-les-Bois, toutes les lumières s'éteignirent d'un seul coup." },
    { at: [-52.1, 341.4], night: true, from: [8, 1.6, 10, -4, 3, 0], to: [6, 1.6, 8, -4, 3.4, 0], secs: 5, who: "conteur", text: "Et quelque part dans le noir, un enfant appelait." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
