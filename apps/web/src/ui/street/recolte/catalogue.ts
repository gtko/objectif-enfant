/** Ce que l'on récolte et ce que l'on pêche dans la région : 20 ressources et 20 poissons. Le nom court est aussi celui du modèle 3D et de l'image. */
export const BIOMES = ["prairie", "foret", "montagne", "marais", "desert"] as const;
export type Biome = (typeof BIOMES)[number];
export const BIOME_NAMES: Readonly<Record<Biome, string>> = { prairie: "Prairie", foret: "Forêt", montagne: "Montagne", marais: "Marais", desert: "Désert" };

/** Le geste décide du mouvement du héros, du bruit et du mot sur le bouton. */
export type Gesture = "cueillir" | "couper" | "creuser";
interface Thing { id: string; name: string; /** Au pluriel, pour les missions : « 5 épis de blé ». */ many: string; note: string; biomes: readonly Biome[]; /** Niveau du héros pour l'obtenir, de 1 à 10. */ level: number; /** Prix de vente, en écus. */ price: number }
export interface Resource extends Thing { gesture: Gesture; /** Coups à donner. */ hits: number; /** Secondes avant la repousse. */ rest: number }
export interface Fish extends Thing { /** Taille du plus petit et du plus grand, en centimètres. */ size: readonly [number, number] }

export const RESOURCES: readonly Resource[] = [
  { id: "ble", name: "Épi de blé", many: "épis de blé", note: "On en fait de la farine, puis du pain.", biomes: ["prairie"], level: 1, price: 1, gesture: "couper", hits: 1, rest: 40 },
  { id: "marguerite", name: "Marguerite", many: "marguerites", note: "Sa tisane soigne les petits bobos.", biomes: ["prairie", "montagne"], level: 1, price: 1, gesture: "cueillir", hits: 1, rest: 40 },
  { id: "lin", name: "Brin de lin", many: "brins de lin", note: "Blanche en tisse des vêtements légers.", biomes: ["prairie"], level: 2, price: 2, gesture: "couper", hits: 2, rest: 50 },
  { id: "miel", name: "Rayon de miel", many: "rayons de miel", note: "Doucement, les abeilles travaillent !", biomes: ["prairie", "foret"], level: 3, price: 4, gesture: "cueillir", hits: 2, rest: 80 },
  { id: "bois", name: "Bûche", many: "bûches", note: "Pour construire et pour se chauffer.", biomes: ["foret", "montagne"], level: 1, price: 2, gesture: "couper", hits: 3, rest: 60 },
  { id: "myrtille", name: "Myrtille", many: "myrtilles", note: "Elle colore la langue en violet.", biomes: ["foret"], level: 1, price: 1, gesture: "cueillir", hits: 1, rest: 45 },
  { id: "champignon", name: "Champignon", many: "champignons", note: "Un cèpe bien rond, parfait en soupe.", biomes: ["foret", "marais"], level: 2, price: 2, gesture: "cueillir", hits: 1, rest: 55 },
  { id: "resine", name: "Goutte de résine", many: "gouttes de résine", note: "Elle colle fort et elle sent le sapin.", biomes: ["foret"], level: 4, price: 5, gesture: "cueillir", hits: 2, rest: 90 },
  { id: "roseau", name: "Roseau", many: "roseaux", note: "On en fait des flûtes et des toits.", biomes: ["marais"], level: 3, price: 3, gesture: "couper", hits: 2, rest: 60 },
  { id: "nenuphar", name: "Fleur de nénuphar", many: "fleurs de nénuphar", note: "Elle s'ouvre le matin et se ferme le soir.", biomes: ["marais"], level: 4, price: 5, gesture: "cueillir", hits: 1, rest: 80 },
  { id: "mousse", name: "Mousse", many: "touffes de mousse", note: "Douce comme un oreiller.", biomes: ["marais", "foret"], level: 5, price: 6, gesture: "cueillir", hits: 2, rest: 80 },
  { id: "luciole", name: "Lanterne à lucioles", many: "lanternes à lucioles", note: "Une petite lumière pour les nuits noires.", biomes: ["marais"], level: 7, price: 10, gesture: "cueillir", hits: 2, rest: 120 },
  { id: "pierre", name: "Pierre", many: "pierres", note: "Solide : idéale pour bâtir une maison.", biomes: ["montagne", "desert"], level: 2, price: 2, gesture: "creuser", hits: 3, rest: 60 },
  { id: "fer", name: "Minerai de fer", many: "minerais de fer", note: "Aldric le fond pour forger des épées.", biomes: ["montagne"], level: 5, price: 7, gesture: "creuser", hits: 4, rest: 100 },
  { id: "edelweiss", name: "Edelweiss", many: "edelweiss", note: "Une étoile blanche qui pousse tout en haut.", biomes: ["montagne"], level: 6, price: 8, gesture: "cueillir", hits: 1, rest: 110 },
  { id: "cristal", name: "Cristal bleu", many: "cristaux bleus", note: "Mélusine dit qu'il garde la magie.", biomes: ["montagne"], level: 10, price: 20, gesture: "creuser", hits: 4, rest: 180 },
  { id: "datte", name: "Datte", many: "dattes", note: "Un fruit sucré, cadeau du palmier.", biomes: ["desert"], level: 4, price: 5, gesture: "cueillir", hits: 1, rest: 70 },
  { id: "cactus", name: "Figue de cactus", many: "figues de cactus", note: "Délicieuse, mais attention aux piquants !", biomes: ["desert"], level: 6, price: 8, gesture: "couper", hits: 2, rest: 90 },
  { id: "sel", name: "Bloc de sel", many: "blocs de sel", note: "Il garde le poisson bon tout l'hiver.", biomes: ["desert"], level: 7, price: 9, gesture: "creuser", hits: 3, rest: 100 },
  { id: "or", name: "Pépite d'or", many: "pépites d'or", note: "Elle brille même à l'ombre.", biomes: ["desert", "montagne"], level: 9, price: 16, gesture: "creuser", hits: 4, rest: 160 },
];

export const FISH: readonly Fish[] = [
  { id: "gardon", name: "Gardon", many: "gardons", note: "Le premier poisson de tous les pêcheurs.", biomes: ["prairie"], level: 1, price: 3, size: [12, 30] },
  { id: "goujon", name: "Goujon", many: "goujons", note: "Petit, rapide, et toujours au fond.", biomes: ["prairie", "foret"], level: 1, price: 3, size: [8, 16] },
  { id: "perche", name: "Perche", many: "perches", note: "Elle porte des rayures de tigre.", biomes: ["prairie", "foret"], level: 2, price: 4, size: [15, 40] },
  { id: "carpe", name: "Carpe", many: "carpes", note: "Elle peut vivre plus de vingt ans.", biomes: ["prairie", "marais"], level: 3, price: 6, size: [30, 80] },
  { id: "ablette", name: "Ablette", many: "ablettes", note: "Un éclair d'argent, toujours en bande.", biomes: ["foret"], level: 1, price: 3, size: [8, 18] },
  { id: "truite", name: "Truite", many: "truites", note: "Elle aime l'eau froide et vive.", biomes: ["foret", "montagne"], level: 2, price: 5, size: [20, 55] },
  { id: "sandre", name: "Sandre", many: "sandres", note: "Il voit très bien la nuit.", biomes: ["foret"], level: 5, price: 9, size: [40, 90] },
  { id: "brochet", name: "Brochet", many: "brochets", note: "Le chasseur de la rivière, plein de dents.", biomes: ["foret"], level: 6, price: 11, size: [50, 120] },
  { id: "tanche", name: "Tanche", many: "tanches", note: "Verte et dorée, elle dort dans la vase.", biomes: ["marais"], level: 3, price: 6, size: [20, 50] },
  { id: "poisson-chat", name: "Poisson-chat", many: "poissons-chats", note: "Ses moustaches goûtent l'eau.", biomes: ["marais"], level: 4, price: 7, size: [20, 60] },
  { id: "anguille", name: "Anguille", many: "anguilles", note: "Elle glisse comme un ruban.", biomes: ["marais"], level: 5, price: 9, size: [40, 100] },
  { id: "silure", name: "Silure", many: "silures", note: "Le géant du marais, plus long que toi !", biomes: ["marais"], level: 8, price: 16, size: [90, 250] },
  { id: "omble", name: "Omble", many: "ombles", note: "Son ventre est rouge comme une braise.", biomes: ["montagne"], level: 4, price: 8, size: [20, 60] },
  { id: "saumon", name: "Saumon", many: "saumons", note: "Il remonte les cascades en sautant.", biomes: ["montagne"], level: 6, price: 11, size: [50, 110] },
  { id: "coregone", name: "Corégone", many: "corégones", note: "Il se cache au plus profond des lacs.", biomes: ["montagne"], level: 7, price: 13, size: [25, 65] },
  { id: "poisson-givre", name: "Poisson-givre", many: "poissons-givre", note: "Ses nageoires sont en glace.", biomes: ["montagne"], level: 9, price: 20, size: [30, 90] },
  { id: "tilapia", name: "Tilapia", many: "tilapias", note: "Il garde ses petits dans sa bouche.", biomes: ["desert"], level: 4, price: 7, size: [15, 45] },
  { id: "crapet-soleil", name: "Crapet-soleil", many: "crapets-soleil", note: "Rond et brillant comme midi.", biomes: ["desert"], level: 5, price: 9, size: [10, 25] },
  { id: "carpe-koi", name: "Carpe koï", many: "carpes koï", note: "On dit qu'elle porte chance.", biomes: ["desert"], level: 7, price: 14, size: [30, 90] },
  { id: "poisson-dragon", name: "Poisson-dragon", many: "poissons-dragons", note: "La légende de l'oasis. Existe-t-il vraiment ?", biomes: ["desert"], level: 10, price: 30, size: [60, 150] },
];

/** Toute la collection, dans l'ordre d'affichage. */
export const THINGS: readonly (Resource | Fish)[] = [...RESOURCES, ...FISH];
export const thingOf = (id: string): Resource | Fish | undefined => THINGS.find((t) => t.id === id);
export const resourceOf = (id: string): Resource | undefined => RESOURCES.find((r) => r.id === id);
export const fishOf = (id: string): Fish | undefined => FISH.find((f) => f.id === id);
export const foundIn = <T extends Thing>(list: readonly T[], biome: Biome): T[] => list.filter((t) => t.biomes.includes(biome));
