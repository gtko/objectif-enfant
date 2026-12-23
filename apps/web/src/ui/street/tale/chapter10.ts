/** Chapitre 10, « Le réveil de Braise » : le vieux dragon, le roi oublié et la fête retrouvée. Chaque phrase est enregistrée. */
import type { Quest } from "./chapters";
import { ON_FLAME, ON_LEFT, ON_RIGHT, SEATS } from "./framing";
import type { Scene } from "./scenes";

export const QUESTS_10: readonly Quest[] = [
  { id: "igloos", chapter: 10, name: "La lampe de cristal", coins: 65, xp: 190, steps: [
    { do: "go", place: "givre" },
    { do: "scene", id: "sommet" },
    { do: "talk", who: "olga", lines: ["Braise, le vieux dragon, dort dans son antre, tout au nord. Il y fait plus noir que dans une cheminée.", "Pour y entrer, il te faut une lampe. Rapporte-moi 4 cristaux bleus !"] },
    { do: "gather", id: "cristal", count: 4 },
    { do: "talk", who: "olga", takes: { cristal: 4 }, lines: ["De beaux cristaux ! Ils gardent la lumière du soleil. Aide-moi à finir la lampe."], thanks: "Bravo ! La lampe est prête. Et n'oublie pas : un dragon, on lui parle poliment.", riddle: {
      cp: ["J'ai 7 cristaux bleus et 6 cristaux blancs. Combien de cristaux ?", ["12", "13", "14"], 1],
      ce1: ["Chaque cristal brille 5 heures, l'un après l'autre. Combien d'heures avec 4 cristaux ?", ["15", "20", "25"], 1],
      college: ["Il fait moins 8 degrés. La nuit, on perd encore 9 degrés. Quelle température fait-il ?", ["moins 1", "moins 17", "17"], 1] } },
  ] },
  { id: "dragon", chapter: 10, name: "L'antre du vieux dragon", coins: 70, xp: 210, steps: [
    { do: "talk", who: "titouan", lines: ["Tu vas voir le dragon ? Pour de vrai ? Attention, ses petits crachent du feu !", "Fais fuir 3 dragonnets, mais sans leur faire mal. Et après, tu me racontes tout !"] },
    { do: "beat", id: "dragonnet", count: 3 },
    { do: "go", place: "antre" },
    { do: "scene", id: "braise" },
    { do: "talk", who: "olga", lines: ["Une invitation ! Bien sûr ! Voilà ce que personne n'avait jamais pensé à faire.", "La fête du pain, c'est à Valdoré. Va voir Maître Froment, et demande-lui la plus belle brioche du royaume !"] },
  ] },
  { id: "brioche", chapter: 10, name: "La brioche du roi", coins: 70, xp: 210, steps: [
    { do: "talk", who: "baker", lines: ["Une brioche pour un roi ? Oh là là ! Mes mains tremblent déjà !", "Apporte-moi 8 épis de blé et 2 rayons de miel. Elle sera dorée comme une couronne."] },
    { do: "gather", id: "ble", count: 8 },
    { do: "gather", id: "miel", count: 2 },
    { do: "talk", who: "baker", takes: { ble: 8, miel: 2 }, lines: ["Et maintenant, la recette. Ne nous trompons pas, c'est pour un roi !"], thanks: "Parfait ! Elle sent si bon que même les nuages ont faim.", riddle: {
      cp: ["Je coupe la brioche en 10 parts. On en mange 4. Combien de parts reste-t-il ?", ["5", "6", "7"], 1],
      ce1: ["Je coupe 4 brioches en 6 parts chacune. Combien de parts ?", ["20", "24", "28"], 1],
      college: ["Il faut 250 grammes de farine pour 4 personnes. Combien de grammes pour 10 personnes ?", ["500", "625", "750"], 1] } },
    { do: "talk", who: "mayor", lines: ["Le roi Aurèle ? Mais oui ! C'est lui qui a inventé la fête du pain ! Et nous l'avions tous oublié.", "Voici son invitation, signée par toute la ville. Porte-la vite là-haut, petit héros !"] },
  ] },
  { id: "aurele", chapter: 10, name: "Le roi oublié", coins: 250, xp: 420, gift: "royale", steps: [
    { do: "go", place: "trone" },
    { do: "scene", id: "terrasse" },
    { do: "boss", id: "roi-oublie", place: "trone" },
    { do: "scene", id: "invitation" },
    { do: "go", place: "givre" },
    { do: "scene", id: "neige" },
    { do: "go", place: "flamme" },
    { do: "scene", id: "fete" },
  ] },
];

const FOLK = { olga: SEATS.left, titouan: SEATS.child } as const;
/** Titouan est plus petit que Pipo : la caméra se met à sa hauteur. */
const ON_BOY = { from: [-1.2, 1.1, 4.6, -3.4, 0.9, 3.8], to: [-1.5, 1.1, 4.4, -3.4, 0.9, 3.8] } as const;
/** Braise tout entier, puis son énorme tête. */
const ON_DRAGON = { from: [6.4, 2, 9.6, 0, 3, 0], to: [5, 1.8, 8.6, 0, 3.4, 0] } as const;
const ON_JAWS = { from: [-3, 2.2, 8.6, 0, 3.6, 0], to: [-2.2, 2.2, 7.6, 0, 3.8, 0] } as const;
const ON_CROWN = { from: [2.4, 1.7, 5.2, 0, 1.9, 0], to: [1.8, 1.7, 4.4, 0, 1.9, 0] } as const;
const GUESTS = { mayor: [-1.9, 2.6], mage: [2.3, 2.4], lison: [-3.4, 3.8], colin: [-4.2, 2.6], baker: [3.9, 3.2], lady: [4.6, 1.4], gardener: [-4.6, 0.6], hunter: [5.2, 4.4] } as const;
export const SCENES_10 = {
  sommet: { near: "givre", crowd: FOLK, hero: [0.2, 5.2], shots: [
    { from: [54, 24, 54, 0, 4, 0], to: [38, 15, 38, 0, 4, 0], secs: 7, who: "conteur", text: "Tout en haut du royaume, la neige craque sous les pieds, et les maisons sont rondes comme des boules de glace." },
    { ...ON_LEFT, secs: 6, who: "olga", text: "Te voilà enfin ! Je suis Olga, la guide. Cette montagne, je la connais par cœur." },
    { ...ON_BOY, secs: 5, who: "titouan", text: "Moi, j'ai vu le dragon ! Il dort, et il fume du nez !" },
  ] },
  braise: { near: "antre", hero: [0.4, 8], beast: ["braise", 0, 0], shots: [
    { from: [-4, 5, 20, 0, 2.6, 0], to: [-3, 3.4, 14, 0, 2.8, 0], secs: 6, who: "conteur", text: "Au fond de la neige, quelque chose d'immense ouvrit un œil doré." },
    { ...ON_JAWS, secs: 7, who: "braise", text: "Qui ose me réveiller ? Oh ! Un tout petit héros, avec une toute petite lampe." },
    { ...ON_DRAGON, secs: 8, who: "braise", text: "Non, je n'ai pas volé les Flammes. Cette nuit-là, j'essayais de les rattraper ! C'est le roi Aurèle qui les a prises." },
    { ...ON_JAWS, secs: 8, who: "braise", text: "Je protège ce royaume depuis cent ans. Mais on ne chasse pas la tristesse avec du feu." },
    { ...ON_DRAGON, secs: 7, who: "braise", text: "Aurèle ne veut pas vos Flammes. Il voudrait juste qu'on l'invite à la fête." },
  ] },
  terrasse: { near: "trone", hero: [0, 10], beast: ["roi-oublie", 0, 0], shots: [
    { from: [14, 6, 17, 0, 1.6, 0], to: [9, 3.6, 12, 0, 1.8, 0], secs: 7, who: "conteur", text: "Sur la plus haute terrasse du royaume, un roi tout gris attendait. Il attendait depuis cent ans." },
    { ...ON_CROWN, secs: 7, who: "king", text: "Allez-vous-en ! Personne ne vient jamais pour moi. On vient seulement pour les Flammes." },
    { from: [-2, 2.6, 15, 0, 1.6, 0], to: [-1, 2.2, 14, 0, 1.6, 0], secs: 7, who: "conteur", text: "Alors sa tristesse tourna autour de lui comme une tempête. Évite ses boules de givre, et ne perds pas courage !", fx: "coup" },
  ] },
  invitation: { near: "trone", hero: [0.4, 3.6], beast: ["roi-oublie", 0, 0], spark: [0.5, 1.4, 1.6], shots: [
    { ...ON_CROWN, secs: 6, who: "king", text: "Pourquoi reviens-tu toujours ? Et qu'est-ce que tu tiens là ?" },
    { from: [4.6, 1.8, 5.6, 0.2, 1.2, 1.8], to: [3.8, 1.6, 4.8, 0.2, 1.2, 1.8], secs: 7, who: "conteur", text: "Le héros lui tendit une brioche encore tiède, et une lettre signée par toute une ville." },
    { ...ON_CROWN, secs: 7, who: "king", text: "Une invitation ? Pour moi ? Personne ne m'avait invité depuis si longtemps." },
    { from: [-3.4, 1.4, 4.6, 0, 1.3, 0.6], to: [-2.8, 1.3, 4, 0, 1.3, 0.6], secs: 6.5, who: "conteur", text: "Une larme tomba. Et là où elle toucha la neige, une fleur poussa." },
    { ...ON_CROWN, secs: 7, who: "king", text: "Reprenez vos Flammes. Je n'aurais jamais dû les garder pour moi tout seul.", fx: "lueur" },
  ] },
  neige: { near: "givre", crowd: FOLK, hero: [0.2, 3.9], flame: "givre", spark: [0.2, 1.35, 3], shots: [
    { ...ON_FLAME, secs: 6.5, who: "conteur", text: "La cinquième Flamme se ralluma, et toute la montagne devint rose.", fx: "on" },
    { ...ON_BOY, secs: 5.5, who: "titouan", text: "Je le savais ! Il est gentil, le dragon ! Je l'avais dit à tout le monde !" },
    { ...ON_LEFT, secs: 6.5, who: "olga", text: "Et maintenant, redescends vite à Valdoré. On ne fait pas attendre un roi !" },
  ] },
  fete: { near: "flamme", crowd: GUESTS, hero: [0.2, 4.6], beast: ["aurele", 0.4, 2], shots: [
    { ...ON_LEFT, secs: 6.5, who: "mayor", text: "Mes amis, voici le roi Aurèle ! Et voici le héros qui l'a retrouvé !" },
    { from: [3, 1.7, 6.8, 0.4, 1.7, 2], to: [2.4, 1.7, 6.2, 0.4, 1.7, 2], secs: 6, who: "king", text: "Cent ans sans brioche. C'était vraiment beaucoup trop long." },
    { from: [1, 1.2, 11, 0, 7, -14], to: [-1, 1.4, 10, 0, 9, -14], secs: 6.5, who: "conteur", text: "Braise passa au-dessus des toits. Et cette fois, personne n'eut peur.", fx: "vol" },
    { ...ON_RIGHT, secs: 6, who: "mage", text: "Tu as rallumé les cinq Flammes. Mais la plus belle, c'est celle que tu as dans le cœur." },
    { from: [7, 3.4, 12, 0, 2, 0], to: [16, 12, 32, 0, 8, 0], secs: 8, who: "conteur", text: "Le royaume avait retrouvé toutes ses couleurs. Mais il reste des trésors à trouver, et des amis à aider.", fx: "envol" },
    { from: [3.4, 1.9, 8.2, 0.2, 1.2, 4.2], to: [2.4, 1.7, 7.4, 0.2, 1.1, 4.4], secs: 4, who: "conteur", text: "Alors, petit héros, on continue ?" },
  ] },
} as const satisfies Readonly<Record<string, Scene>>;
