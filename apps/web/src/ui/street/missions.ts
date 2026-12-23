/** Les vingt livraisons de la ville. Chaque phrase est enregistrée : changer un texte demande de refaire sa voix. */
export const LEVELS = ["cp", "ce1", "college"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES: Readonly<Record<Level, string>> = { cp: "CP", ce1: "CE1", college: "Collège" };

/** Habitants, par nom court. */
export const NAMES = {
  baker: "Maître Froment", seller: "Capucine", smith: "Aldric le forgeron", lady: "Dame Isaure", weaver: "Blanche la tisserande", colin: "Petit Colin", lison: "Lison",
  hunter: "Gontran le chasseur", mage: "Mélusine", mayor: "Théodule le maire", gardener: "Margot la jardinière",
  captain: "Capitaine Bourrasque", miller: "Perrine la meunière", nino: "Nino le mousse",
  keeper: "Barnabé le passeur", ondine: "Ondine", rosalie: "Dame Rosalie", basile: "Basile", witch: "Ortie la sorcière",
  zahra: "Zahra", malik: "Malik", tarek: "Tarek le caravanier", idris: "Idris le savant", noor: "Noor l'astronome",
  berta: "Berta la forgeronne", anselme: "Anselme le berger", olga: "Olga la guide", titouan: "Titouan",
  woodman: "Gaspard le bûcheron", ranger: "Sylvette", mamie: "Mamie Luciole", lampist: "Firmin le lanternier", pipo: "Pipo",
} as const;
export type Npc = keyof typeof NAMES;

/** Question, réponses proposées, rang de la bonne. */
export type Riddle = readonly [question: string, answers: readonly [string, string, string], right: 0 | 1 | 2];
export interface Mission {
  from: Npc; to: Npc;
  /** Ce que l'on transporte. */
  item: string;
  ask: string; thanks: string;
  riddles: Readonly<Record<Level, Riddle>>;
}

export const MISSIONS: readonly Mission[] = [
  { from: "baker", to: "seller", item: "un pain chaud", ask: "Bonjour, petit héros ! Porte ce pain tout chaud à Capucine, au marché de fruits.", thanks: "Bravo ! Et miam, ce pain croustille. Merci !", riddles: {
    cp: ["J'ai 7 pommes rouges et 5 pommes vertes. Combien de pommes en tout ?", ["11", "12", "13"], 1],
    ce1: ["J'ai 3 paniers de 5 pommes. Combien de pommes en tout ?", ["12", "15", "18"], 1],
    college: ["Ma caisse de pommes coûte 15 écus. Je baisse le prix de 20 pour cent. Combien coûte-t-elle ?", ["10 écus", "12 écus", "13 écus"], 1] } },
  { from: "seller", to: "smith", item: "un panier de pommes", ask: "Aldric travaille dur à la forge. Apporte-lui ce panier de pommes, s'il te plaît.", thanks: "Bien joué ! Des pommes, voilà de quoi reprendre des forces.", riddles: {
    cp: ["J'avais 10 clous. J'en ai utilisé 4. Combien m'en reste-t-il ?", ["5", "6", "7"], 1],
    ce1: ["J'ai 42 clous et j'en utilise 15. Combien m'en reste-t-il ?", ["27", "33", "37"], 0],
    college: ["Une barre de fer mesure un mètre vingt. J'en coupe les trois quarts. Quelle longueur ai-je coupée ?", ["80 cm", "90 cm", "100 cm"], 1] } },
  { from: "smith", to: "mage", item: "un petit chaudron", ask: "Ce chaudron est réparé. Porte-le à Mélusine, à l'étal des potions.", thanks: "Exact ! Mon chaudron est comme neuf. Attention, il va faire des bulles !", riddles: {
    cp: ["Dans le mot potion, quelle lettre vois-tu en premier ?", ["P", "T", "B"], 0],
    ce1: ["Quel est le contraire du mot chaud ?", ["tiède", "froid", "brûlant"], 1],
    college: ["Ma potion contient 2 doses d'eau pour 3 doses de miel. Avec 6 doses d'eau, combien faut-il de doses de miel ?", ["7", "8", "9"], 2] } },
  { from: "mage", to: "gardener", item: "un élixir pour les fleurs", ask: "Cet élixir fait pousser les fleurs. Donne-le à Margot, près de la charrette sur la place.", thanks: "C'est juste ! Mes fleurs vont être magnifiques grâce à toi.", riddles: {
    cp: ["Je plante 6 tulipes, puis encore 6. Combien de tulipes en tout ?", ["10", "12", "14"], 1],
    ce1: ["Je plante 4 rangées de 6 tulipes. Combien de tulipes en tout ?", ["20", "24", "28"], 1],
    college: ["Mon jardin est un rectangle de 8 mètres sur 5. Quelle est son aire ?", ["26 m²", "40 m²", "45 m²"], 1] } },
  { from: "gardener", to: "mayor", item: "un bouquet", ask: "Voici un bouquet pour monsieur le maire. Il attend devant sa grande maison.", thanks: "Parfait ! Quel beau bouquet. La ville est fière de toi.", riddles: {
    cp: ["Quel nombre vient juste après 19 ?", ["18", "20", "21"], 1],
    ce1: ["Quel nombre est le plus grand ?", ["389", "398", "308"], 1],
    college: ["Quel nombre est le plus grand ?", ["3,09", "3,4", "3,38"], 1] } },
  { from: "mayor", to: "lady", item: "une lettre cachetée", ask: "Cette lettre est pour Dame Isaure. Elle se promène dans la rue, ouvre l'œil !", thanks: "Très bien ! Une lettre du maire ? Il m'invite au bal, quelle joie !", riddles: {
    cp: ["Combien de syllabes entends-tu dans le mot promenade ?", ["2", "3", "5"], 1],
    ce1: ["Dans la phrase « la dame lit une lettre », quel mot est le verbe ?", ["dame", "lit", "lettre"], 1],
    college: ["Dans la phrase « la lettre est lue par la dame », qui fait l'action ?", ["la lettre", "la dame", "le maire"], 1] } },
  { from: "lady", to: "weaver", item: "un ruban de soie", ask: "Il me faut une robe pour le bal ! Montre ce ruban de soie à Blanche la tisserande.", thanks: "Tout juste ! Avec ce ruban, je vais coudre une robe de princesse.", riddles: {
    cp: ["J'ai 3 bobines bleues, 2 bobines rouges et 4 bobines jaunes. Combien de bobines ?", ["8", "9", "10"], 1],
    ce1: ["J'ai 50 centimètres de tissu et j'en coupe la moitié. Combien reste-t-il ?", ["20 cm", "25 cm", "30 cm"], 1],
    college: ["Je partage 3 mètres de tissu en 5 morceaux égaux. Combien mesure un morceau ?", ["50 cm", "60 cm", "75 cm"], 1] } },
  { from: "weaver", to: "lison", item: "une poupée de chiffon", ask: "J'ai recousu la poupée de Lison. Elle joue autour de la fontaine.", thanks: "Oui ! Ma poupée ! Merci, merci, merci !", riddles: {
    cp: ["J'ai 8 billes. J'en perds 3. Combien il m'en reste ?", ["4", "5", "6"], 1],
    ce1: ["J'ai 18 billes et on est 2 amis. On partage. Combien de billes chacun ?", ["8", "9", "10"], 1],
    college: ["J'ai 3 billes rouges et 1 bille bleue dans mon sac. Quelle chance ai-je de tirer la bleue ?", ["1 sur 2", "1 sur 3", "1 sur 4"], 2] } },
  { from: "lison", to: "colin", item: "une balle en cuir", ask: "Tu peux rendre sa balle à Colin ? Il court partout, attrape-le !", thanks: "Trop fort ! Ma balle ! On fait la course ?", riddles: {
    cp: ["Quel jour vient juste après mardi ?", ["lundi", "mercredi", "jeudi"], 1],
    ce1: ["Combien y a-t-il de minutes dans une heure ?", ["30", "60", "100"], 1],
    college: ["Je pars à 14 heures 45 et je joue pendant 50 minutes. À quelle heure je rentre ?", ["15 h 25", "15 h 35", "15 h 45"], 1] } },
  { from: "colin", to: "baker", item: "une pièce trouvée par terre", ask: "J'ai trouvé cette pièce devant la boulangerie. Tu la rends à Maître Froment ?", thanks: "C'est ça ! Vous êtes honnêtes, les enfants. Voilà ta récompense.", riddles: {
    cp: ["Un croissant coûte 2 écus. Combien coûtent 3 croissants ?", ["5 écus", "6 écus", "8 écus"], 1],
    ce1: ["Un gâteau coûte 7 écus. Tu me donnes 10 écus. Combien je te rends ?", ["2 écus", "3 écus", "4 écus"], 1],
    college: ["Pour 4 brioches, il faut 300 grammes de farine. Combien en faut-il pour 10 brioches ?", ["600 g", "750 g", "900 g"], 1] } },
  { from: "baker", to: "hunter", item: "un gros sandwich", ask: "Gontran part à la chasse le ventre vide. Porte-lui ce sandwich, près de la grande porte.", thanks: "Bonne réponse ! Avec ce sandwich, je pourrais affronter dix sangliers.", riddles: {
    cp: ["J'ai vu 4 traces de pattes ici, et 4 traces là-bas. Combien de traces ?", ["6", "8", "9"], 1],
    ce1: ["5 loups marchent dans la neige. Combien de pattes en tout ?", ["10", "15", "20"], 2],
    college: ["Un sanglier court à 40 kilomètres par heure. Quelle distance parcourt-il en 15 minutes ?", ["4 km", "10 km", "15 km"], 1] } },
  { from: "hunter", to: "weaver", item: "une peau à coudre", ask: "Blanche va me coudre un sac avec cette peau. Tu veux bien la lui porter ?", thanks: "Bravo ! Je me mets au travail tout de suite.", riddles: {
    cp: ["Quel mot rime avec bouton ?", ["mouton", "chemise", "aiguille"], 0],
    ce1: ["On dit un cheval, des...", ["chevals", "chevaux", "chevaus"], 1],
    college: ["Quelle phrase est bien écrite ?", ["Elles sont parties", "Elles sont partis", "Elles sont partie"], 0] } },
  { from: "weaver", to: "mayor", item: "le nouveau drapeau", ask: "Le drapeau de la ville est prêt ! Monsieur le maire l'attend devant sa maison.", thanks: "Superbe ! Ce drapeau flottera sur la plus haute tour.", riddles: {
    cp: ["Combien de côtés a un triangle ?", ["3", "4", "5"], 0],
    ce1: ["Un drapeau carré mesure 2 mètres de côté. Combien mesure le tour du drapeau ?", ["4 mètres", "6 mètres", "8 mètres"], 2],
    college: ["Dans un triangle, deux angles mesurent 50 et 60 degrés. Combien mesure le troisième ?", ["60 degrés", "70 degrés", "80 degrés"], 1] } },
  { from: "mayor", to: "smith", item: "la clé de la ville", ask: "Catastrophe, la clé de la ville est tordue ! Vite, porte-la à Aldric.", thanks: "Correct ! Deux coups de marteau, et ta clé sera toute droite.", riddles: {
    cp: ["Je tape 5 coups de marteau, puis 5, puis encore 5. Combien de coups ?", ["10", "15", "20"], 1],
    ce1: ["Combien font 6 fois 7 ?", ["36", "42", "48"], 1],
    college: ["Combien font 3 plus 4 fois 5 ?", ["23", "35", "60"], 0] } },
  { from: "smith", to: "gardener", item: "un arrosoir réparé", ask: "Margot doit s'impatienter. Son arrosoir est réparé, tu peux le lui rendre ?", thanks: "Gagné ! Mon arrosoir ne fuit plus, mes salades te remercient.", riddles: {
    cp: ["Mon arrosoir fait 2 litres. Je le remplis 5 fois. Combien de litres ?", ["7", "10", "12"], 1],
    ce1: ["Quelle saison vient juste après l'hiver ?", ["l'été", "le printemps", "l'automne"], 1],
    college: ["Que fabriquent les plantes grâce à la lumière du soleil ?", ["du sucre", "du sel", "du fer"], 0] } },
  { from: "gardener", to: "mage", item: "des herbes magiques", ask: "J'ai cueilli des herbes qui brillent la nuit. Mélusine les attend pour sa potion.", thanks: "Merveilleux ! Ces herbes sentent la lune et la réglisse.", riddles: {
    cp: ["J'ai 9 fioles. Combien en faut-il encore pour en avoir 10 ?", ["1", "2", "3"], 0],
    ce1: ["Combien faut-il ajouter à 65 pour arriver à 100 ?", ["25", "35", "45"], 1],
    college: ["Il faisait moins 4 degrés. La température monte de 9 degrés. Combien fait-il ?", ["4 degrés", "5 degrés", "13 degrés"], 1] } },
  { from: "mage", to: "lady", item: "un parfum de rose", ask: "Dame Isaure m'a commandé ce parfum de rose. Retrouve-la dans la rue.", thanks: "Bien sûr ! Hum, ce parfum sent tout un jardin.", riddles: {
    cp: ["Dans le mot rose, combien y a-t-il de lettres ?", ["3", "4", "5"], 1],
    ce1: ["Quel mot veut dire la même chose que joli ?", ["beau", "petit", "rapide"], 0],
    college: ["Quel mot est un adjectif ?", ["parfumer", "parfum", "parfumé"], 2] } },
  { from: "lady", to: "colin", item: "une invitation au bal", ask: "Les enfants sont aussi invités au bal ! Donne cette invitation à Petit Colin.", thanks: "Ouais ! Je vais danser toute la nuit !", riddles: {
    cp: ["Au bal, il y a 5 filles et 5 garçons. Combien d'enfants ?", ["9", "10", "11"], 1],
    ce1: ["Le bal commence à 8 heures et dure 3 heures. À quelle heure finit-il ?", ["10 heures", "11 heures", "12 heures"], 1],
    college: ["Un quart des 60 invités sont des enfants. Combien d'enfants ?", ["12", "15", "20"], 1] } },
  { from: "colin", to: "seller", item: "la liste des courses", ask: "Maman m'a donné une liste de courses, mais moi, je joue ! Tu la portes à Capucine ?", thanks: "Bien compté ! Sacré Colin. Je lui prépare son panier.", riddles: {
    cp: ["Sur la liste, il y a 10 carottes et 4 choux. Combien de légumes ?", ["13", "14", "15"], 1],
    ce1: ["Une carotte coûte 2 écus. Combien coûtent 9 carottes ?", ["16 écus", "18 écus", "20 écus"], 1],
    college: ["2 choux et 1 melon coûtent 11 écus. Un melon coûte 5 écus. Combien coûte un chou ?", ["2 écus", "3 écus", "6 écus"], 1] } },
  { from: "seller", to: "mayor", item: "le grand gâteau du bal", ask: "Dernière livraison : le grand gâteau du bal, pour monsieur le maire. Ne le fais pas tomber !", thanks: "Bravo ! Grâce à toi, la fête est sauvée. Tu es le héros de la ville !", riddles: {
    cp: ["Le gâteau a 10 bougies. J'en souffle 7. Combien brûlent encore ?", ["2", "3", "4"], 1],
    ce1: ["Je coupe le gâteau en 24 parts pour 8 invités. Combien de parts chacun ?", ["2", "3", "4"], 1],
    college: ["On mange les deux tiers des 36 parts du gâteau. Combien en reste-t-il ?", ["12", "18", "24"], 0] } },
];

/** Phrases de tous les jours, et encouragement après une erreur. */
export const CHATTER: Readonly<Record<Npc, readonly [hello: string, again: string]>> = {
  baker: ["Le four est bien chaud, et ça sent bon la brioche !", "Presque ! Compte tranquillement, et essaie encore."],
  seller: ["Pommes croquantes, carottes du potager ! Tout vient de la ferme.", "Pas tout à fait. Réfléchis encore un peu !"],
  smith: ["Attention, l'enclume est chaude !", "Hum, non. Frappe encore, tu vas y arriver !"],
  lady: ["Quelle belle fin d'après-midi pour se promener.", "Oh, pas tout à fait. Essaie encore, prends ton temps."],
  weaver: ["Chaque fil compte, comme chaque ami.", "Non, mais tu y es presque. Essaie encore !"],
  colin: ["Tu ne m'attraperas pas !", "Perdu ! Allez, essaie encore !"],
  lison: ["On joue à chat autour de la fontaine ?", "Non, c'est pas ça ! Essaie encore !"],
  hunter: ["Les bêtes sont dehors, derrière la grande porte. Bonne chasse !", "Raté ! Un bon chasseur vise deux fois."],
  mage: ["Bienvenue dans ma boutique ! Des épées, des chapeaux, et même un petit compagnon.", "Mes bulles disent non. Regarde bien, et recommence."],
  mayor: ["Bienvenue dans notre belle ville, jeune héros.", "Ce n'est pas cela. Réfléchis, la ville croit en toi !"],
  gardener: ["Bonjour ! Regarde comme mes fleurs sont belles.", "Pas encore. Une bonne réponse pousse doucement !"],
  captain: ["Ohé, moussaillon ! Le vent est bon aujourd'hui.", "Tu dérives un peu ! Reprends la barre, et essaie encore."],
  miller: ["Avec du bon blé et un peu de vent, on nourrit tout un royaume.", "Pas tout à fait. On remoud le problème, et on recommence !"],
  nino: ["Quand je serai grand, je serai pirate. Mais un pirate gentil !", "Raté ! Mais c'était presque ça. Essaie encore !"],
  woodman: ["Un arbre coupé, deux arbres plantés. C'est la règle, ici.", "Non, petit. Mesure deux fois avant de couper !"],
  ranger: ["Marche doucement. La forêt écoute.", "Pas encore. Respire, regarde bien, et recommence."],
  mamie: ["Assieds-toi près du feu, mon petit. Tu as l'air fatigué.", "Presque, mon petit. Prends ton temps, on n'est pas pressés."],
  lampist: ["Une lanterne, c'est un petit morceau de soleil dans une boîte.", "Ça ne s'allume pas ! Cherche encore un peu."],
  pipo: ["Plus tard, je dompterai des araignées géantes !", "Non ! Essaie encore, moi aussi je me suis trompé."],
  keeper: ["Ici, l'eau passe partout. Et moi, je passe sur l'eau.", "Tu prends l'eau, là ! Écope un peu, et recommence."],
  ondine: ["Chut, tu fais peur aux poissons ! Mais non, je rigole.", "Raté, il s'est échappé ! Relance ta ligne."],
  rosalie: ["Bienvenue à Roseline. Essuie tes pieds, s'il te plaît.", "Non, ce n'est pas cela. Reprends calmement."],
  basile: ["Quand je serai grand, j'aurai un chaudron !", "Perdu ! Moi non plus, je ne savais pas."],
  witch: ["Un peu de mousse, beaucoup de patience. Voilà le secret.", "Plouf, raté ! Ce n'est pas grave, on touille et on recommence."],
  zahra: ["À l'ombre d'un palmier, tout va mieux.", "Hum, non. Le soleil t'a tapé sur la tête ! Bois un peu, et réessaie."],
  malik: ["Un jour, j'aurai une caravane de cent autruches !", "Raté ! On recommence ?"],
  tarek: ["La route est longue, mais les histoires sont belles.", "Tu tournes en rond, là ! Reprends la piste."],
  idris: ["Attends, ne marche pas là ! C'est peut-être un trésor. Ah non, c'est un caillou.", "Aïe, ce n'est pas cela. Moi aussi, je me trompe tout le temps."],
  berta: ["Ici, même les cailloux ont froid aux pieds.", "Clang ! Raté. Reprends ton élan, et frappe encore."],
  anselme: ["Un bouquetin ne tombe jamais. Enfin, sauf Flocon, le lundi.", "Bêêê ! Ça, c'est non. Essaie encore."],
  olga: ["Un pas après l'autre, et on arrive toujours en haut.", "Mauvais chemin ! On fait demi-tour, et on recommence."],
  titouan: ["J'ai fait un dragon de neige. Il a fondu en crachant du feu !", "Non ! Tu veux un indice ? Moi non plus, je ne sais pas."],
  noor: ["Chaque étoile a un nom. Laquelle veux-tu connaître ?", "Presque ! Regarde encore, bien calmement."],
};

/** Les deux premières chasses, données par Gontran. */
export const HUNTS = [
  { beast: "slime", count: 3, ask: "Des gelées géantes ont envahi les prés ! Passe la grande porte et chasses-en trois. Saute quand elles bondissent !", thanks: "Trois gelées, bravo ! Tu as l'âme d'un grand chasseur.", reward: 30 },
  { beast: "boar", count: 1, ask: "Un sanglier de mousse rôde du côté de la forêt. Quand il gratte le sol, il va charger. Écarte-toi, puis frappe !", thanks: "Tu as vaincu le sanglier de mousse ! Toute la ville va parler de toi.", reward: 60 },
] as const;

/** Toutes les phrases à enregistrer : nom du fichier, qui parle, texte. */
export function voiceLines(): { file: string; who: Npc; text: string }[] {
  const lines = MISSIONS.flatMap((m, i) => [
    { file: `m${i + 1}-ask`, who: m.from, text: m.ask },
    ...LEVELS.map((level) => ({ file: `m${i + 1}-${level}`, who: m.to, text: m.riddles[level][0] })),
    { file: `m${i + 1}-thanks`, who: m.to, text: m.thanks },
  ]);
  const chatter = (Object.keys(CHATTER) as Npc[]).flatMap((who) => [{ file: `${who}-hello`, who, text: CHATTER[who][0] }, { file: `${who}-again`, who, text: CHATTER[who][1] }]);
  return [...lines, ...chatter, ...HUNTS.flatMap((h, i) => [{ file: `h${i + 1}-ask`, who: "hunter" as Npc, text: h.ask }, { file: `h${i + 1}-thanks`, who: "hunter" as Npc, text: h.thanks }])];
}

/** Modèle 3D de ce que l'on transporte, dans l'ordre des missions. */
export const PROPS = ["loaf", "apples", "cauldron", "potion", "flowers", "letter", "ribbon", "doll", "ball", "coin", "sandwich", "pouch", "flag", "key", "bucket", "herbs", "perfume", "letter", "list", "cake"] as const;
