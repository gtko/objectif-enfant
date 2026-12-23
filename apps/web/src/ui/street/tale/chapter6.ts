/** Chapitre 6, « La sorcière qui soigne » : Roseline, Ortie et le serpent des brumes. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_CHILD, ON_FLAME, ON_KING, ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_6: readonly Quest[] = [
  { id: "rumeur", chapter: 6, name: "Des volets bien fermés", coins: 45, xp: 120, steps: [
    { do: "talk", who: "keeper", lines: ["Roseline est au nord-est, sur la route du désert. Mes cousins y habitent, et ils toussent tous depuis une semaine.", "Porte-leur 5 champignons pour une bonne soupe, et dis-leur bonjour de ma part !"] },
    { do: "gather", id: "champignon", count: 5 },
    { do: "go", place: "roseline" },
    { do: "scene", id: "rumeur" },
    { do: "talk", who: "rosalie", takes: { champignon: 5 }, lines: ["De la soupe, quelle bonne idée ! Atchoum ! Oh, pardon."], thanks: "C'est juste. Oh là là, tant de malades !", riddle: {
      cp: ["Hier, 6 personnes toussaient. Aujourd'hui, 6 de plus. Combien de malades ?", ["11", "12", "13"], 1],
      ce1: ["Un malade prend 3 cuillères de sirop par jour. Combien en 7 jours ?", ["18", "21", "24"], 1],
      college: ["Roseline a 80 habitants. 35 pour cent sont malades. Combien de malades ?", ["24", "28", "35"], 1] } },
  ] },
  { id: "hutte", chapter: 6, name: "La hutte de la sorcière", coins: 45, xp: 130, steps: [
    { do: "talk", who: "rosalie", lines: ["Tout ça, c'est la faute d'Ortie, la sorcière ! Sa hutte est à l'ouest, au milieu du marais.", "Va voir ce qu'elle prépare dans son chaudron. Mais méfie-toi, des feux follets gardent le chemin : chasse-en 4 !"] },
    { do: "beat", id: "feufollet", count: 4 },
    { do: "go", place: "hutte" },
    { do: "scene", id: "chaudron" },
    { do: "talk", who: "witch", lines: ["Je ne jette pas de sorts, je prépare des remèdes ! Mais personne n'ose venir les chercher.", "Il me manque 6 touffes de mousse et 5 fleurs de nénuphar. Tu veux bien m'aider ?"] },
    { do: "gather", id: "mousse", count: 6 },
    { do: "gather", id: "nenuphar", count: 5 },
    { do: "talk", who: "witch", takes: { mousse: 6, nenuphar: 5 }, lines: ["Merci, mon poussin. Maintenant, il faut doser. Une goutte de trop, et on devient tout vert !"], thanks: "Parfait ! Et personne n'est devenu vert.", riddle: {
      cp: ["Je verse 10 gouttes, puis 7, puis 3. Combien de gouttes ?", ["17", "20", "23"], 1],
      ce1: ["Je remplis 4 flacons de 25 gouttes. Combien de gouttes ?", ["75", "100", "125"], 1],
      college: ["Mon chaudron contient 4 litres et demi. Combien de flacons de 15 centilitres ?", ["30", "45", "300"], 0] } },
  ] },
  { id: "remede", chapter: 6, name: "Un remède pour Basile", coins: 45, xp: 130, steps: [
    { do: "talk", who: "witch", lines: ["Porte ce flacon au petit Basile, il tousse plus fort que les autres. Et ne dis pas que ça vient de moi, il aurait peur."] },
    { do: "talk", who: "basile", lines: ["Kof, kof ! C'est pour moi ? Ça sent la menthe, et un peu la grenouille."], thanks: "Hé, je ne tousse plus ! C'est la sorcière qui a fait ça ? Alors, elle est gentille !", riddle: {
      cp: ["Je dois boire 2 gorgées le matin, 2 à midi et 2 le soir. Combien de gorgées ?", ["4", "6", "8"], 1],
      ce1: ["Il est 8 heures. Je reprends du sirop dans 6 heures. Quelle heure sera-t-il ?", ["12 heures", "14 heures", "16 heures"], 1],
      college: ["J'avais 39 degrés et demi de fièvre. J'ai perdu 2,3 degrés. Combien ai-je maintenant ?", ["36,8", "37,2", "37,8"], 1] } },
    { do: "talk", who: "rosalie", lines: ["Basile est guéri ? Et c'est Ortie qui l'a soigné ? Oh. Je crois que nous avons été très injustes.", "Mais alors, d'où vient cette maladie ? Retourne la voir, je t'en prie. Elle le sait peut-être."] },
    { do: "go", place: "hutte" },
    { do: "scene", id: "roigris" },
  ] },
  { id: "serpent", chapter: 6, name: "Le serpent des brumes", coins: 140, xp: 260, gift: "rose", steps: [
    { do: "talk", who: "witch", lines: ["Depuis cette nuit-là, le serpent des brumes souffle un brouillard gris. C'est lui qui fait tousser tout le monde.", "Attrape 3 lanternes à lucioles : leur lumière traverse la brume. Le serpent dort au nord de Roseline, près de la route."] },
    { do: "gather", id: "luciole", count: 3 },
    { do: "go", place: "brumes" },
    { do: "scene", id: "souffle" },
    { do: "boss", id: "serpent-brumes", place: "brumes" },
    { do: "scene", id: "mue" },
    { do: "go", place: "roseline" },
    { do: "scene", id: "pardon" },
  ] },
];

const FOLK = { rosalie: SEATS.left, basile: SEATS.child } as const;
export const SCENES_6 = {
  rumeur: { near: "roseline", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [-56, 20, 48, 0, 4, 0], to: [-38, 13, 34, 0, 4, 0], secs: 6, who: "conteur", text: "À Roseline, les maisons sont des champignons, et d'habitude, on y rit toute la journée." },
    { from: [12, 2, 12, 0, 2, 0], to: [9, 2, 9, 0, 2, 0], secs: 5, who: "conteur", text: "Mais ce matin-là, on n'entendait que des atchoum et des kof kof." },
    { ...ON_LEFT, secs: 6, who: "rosalie", text: "N'approche pas trop, tu pourrais tomber malade ! C'est un mauvais sort de la sorcière, j'en suis sûre." },
    { ...ON_CHILD, secs: 4, who: "basile", text: "Kof, kof ! Elle a un chapeau pointu. C'est une preuve, non ?" },
  ] },
  chaudron: { near: "hutte", crowd: { witch: [-1.6, 1.4] }, hero: [1.4, -2.2], shots: [
    { from: [-9, 4, -11, 0, 2, 3], to: [-6, 2.4, -8, 0, 2, 3], secs: 5.5, who: "conteur", text: "Tout au fond du marais, une fumée violette sortait d'une petite hutte." },
    { from: [-0.4, 1.6, -0.6, -1.6, 1.5, 1.4], to: [-0.6, 1.6, -0.4, -1.6, 1.5, 1.4], secs: 6.5, who: "witch", text: "Tu n'as pas peur de moi ? Tiens donc ! D'habitude, on s'enfuit en criant, et on perd ses chaussures." },
  ] },
  roigris: { near: "hutte", crowd: { witch: [-1.6, 1.4] }, hero: [1.4, -2.2], shots: [
    { from: [-0.4, 1.6, -0.6, -1.6, 1.5, 1.4], to: [-0.6, 1.6, -0.4, -1.6, 1.5, 1.4], secs: 6, who: "witch", text: "La nuit où les Flammes se sont éteintes, j'ai vu passer quelqu'un. Un roi, tout gris, avec une vieille couronne." },
    { ...ON_KING, night: true, secs: 6.5, who: "witch", text: "Il n'avait pas l'air méchant. Il avait l'air triste, comme quelqu'un que tout le monde a oublié." },
    { from: [-0.4, 1.6, -0.6, -1.6, 1.5, 1.4], to: [-0.6, 1.6, -0.4, -1.6, 1.5, 1.4], secs: 6, who: "witch", text: "Et le dragon Braise volait derrière lui. Pas pour l'aider, non. Pour l'arrêter." },
  ] },
  souffle: { near: "brumes", hero: [0, 11], beast: ["serpent-brumes", 0, 0], shots: [
    { from: [6, 1, 7, 0, 1.2, 0], to: [4.2, 1.1, 5.4, 0, 1.4, 0], secs: 5.5, who: "conteur", text: "Le serpent des brumes se dressa, plus haut qu'une maison de champignon.", fx: "sort" },
    { from: [-2, 2.4, 15, 0, 1.2, 0], to: [-1, 2, 14, 0, 1.2, 0], secs: 5.5, who: "conteur", text: "Quand il crache sa brume, cours sur le côté. Et vise-le quand il reprend son souffle !", fx: "coup" },
  ] },
  mue: { near: "brumes", hero: [0.4, 5.6], beast: ["serpent-brumes", 0, 0], spark: [0, 0.7, 2.6], shots: [
    { from: [4, 1.6, 6, 0, 1, 0], to: [3, 1.5, 5, 0, 1, 0], secs: 6, who: "conteur", text: "Le serpent éternua si fort que tout le brouillard s'envola. Lui aussi, il était enrhumé !" },
    { from: [3.4, 1.5, 9.4, 0, 1.9, 1], to: [2.6, 1.3, 8.4, 0, 1.7, 1.2], secs: 6, who: "conteur", text: "Pour dire merci, il posa une étincelle aux pieds du héros.", fx: "lueur" },
  ] },
  pardon: { near: "roseline", crowd: { ...FOLK, witch: SEATS.right }, hero: [0.2, 3.9], flame: "roseline", spark: [0.2, 1.35, 3], shots: [
    { ...ON_LEFT, secs: 6, who: "rosalie", text: "Ortie, nous avons dit des choses méchantes, et elles étaient fausses. Pardon. Tu veux bien rester avec nous ?", fx: "lueur" },
    { ...ON_RIGHT, secs: 5, who: "witch", text: "Oh, là, là. J'ai une poussière dans l'œil. Oui. Oui, je veux bien.", fx: "lueur" },
    { ...ON_CHILD, secs: 3.5, who: "basile", text: "Et moi, je veux un chapeau pointu !", fx: "lueur" },
    { ...ON_FLAME, secs: 6, who: "conteur", text: "La grande Flamme du Marais se ralluma, et chaque nénuphar retrouva sa couleur.", fx: "on" },
    { from: [0.9, 1.6, 0.8, 2.3, 1.5, 2.4], to: [1.2, 1.6, 1.1, 2.3, 1.5, 2.4], secs: 7, who: "witch", text: "Le roi gris marchait vers le désert. À Oasis-des-Palmes, une caravane a disparu. Va vite, mon poussin." },
    { ...ON_KING, secs: 7, who: "conteur", text: "Sur la montagne, le roi écouta le vent. Quelqu'un, tout en bas, avait enfin parlé de lui." },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
