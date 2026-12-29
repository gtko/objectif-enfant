/**
 * Illustrations « Objectif Enfant » (mascotte Pépite, avatars, récompenses, comportements).
 * Le champ `emoji` stocké côté serveur (16 caractères max) accepte soit un emoji, soit `i:<clé>` pour une illustration.
 * Les anciens emojis connus sont affichés avec l'illustration la plus proche (table LEGACY).
 */

const FILES = import.meta.glob<string>("../assets/art/*.webp", { eager: true, query: "?url", import: "default" });

/** Clé (nom de fichier sans extension) → URL de l'asset. */
export const ART_SRC: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1, -".webp".length), url]),
);

export const ART_PREFIX = "i:";
/** Repli quand une clé `i:` est inconnue : on n'affiche jamais « i:… ». */
export const FALLBACK_EMOJI = "⭐";

/** Libellés français, dans l'ordre d'affichage des sélecteurs. */
export const ART_LABELS: Readonly<Record<string, string>> = {
  "mascot-wave": "Pépite", "mascot-cheer": "Pépite fait la fête", "mascot-sad": "Pépite triste", "mascot-sleep": "Pépite dort",
  "mascot-think": "Pépite réfléchit", "mascot-gift": "Pépite et un cadeau", "mascot-coins": "Pépite et ses pièces",
  coin: "Pièce",
  "av-fox": "Renard", "av-dino": "Dinosaure", "av-unicorn": "Licorne", "av-panda": "Panda", "av-cat": "Chat", "av-dog": "Chien",
  "av-rabbit": "Lapin", "av-lion": "Lion", "av-owl": "Hibou", "av-octopus": "Pieuvre", "av-robot": "Robot",
  "av-astronaut": "Astronaute", "av-dragon": "Dragon", "av-penguin": "Pingouin", "av-bear": "Ours", "av-koala": "Koala",
  "av-frog": "Grenouille", "av-tiger": "Tigre",
  "nav-kids": "Enfants", "nav-rules": "Règles", "nav-shop": "Boutique", "nav-purchases": "Achats", "nav-settings": "Réglages",
  "nav-world": "Aventure", "nav-home": "Accueil", "nav-hero": "Héros", "nav-history": "Histoire",
  "rw-gamecoins": "Crédits de jeu", "rw-blocks": "Jeu de construction", "rw-controller": "Jeu vidéo", "rw-movie": "Film",
  "rw-pizza": "Pizza", "rw-icecream": "Glace", "rw-gift": "Cadeau", "rw-ticket": "Sortie", "rw-tablet": "Tablette",
  "rw-park": "Parc", "rw-bike": "Vélo", "rw-book": "Livre", "rw-sleepover": "Soirée pyjama", "rw-cake": "Gâteau",
  "bh-star": "Étoile", "bh-heart": "Gentillesse", "bh-thumb": "Bravo", "bh-broom": "Rangement", "bh-homework": "Devoirs",
  "bh-tooth": "Dents", "bh-bed": "Coucher", "bh-shout": "Cris", "bh-fight": "Bagarre", "bh-plate": "Repas",
  "bh-screen": "Écran", "bh-clock": "Heure", "bh-hands": "Aide", "bh-noise": "Bruit",
};

export const ART_KEYS: readonly string[] = Object.keys(ART_LABELS);
const byPrefix = (p: string) => ART_KEYS.filter((k) => k.startsWith(p));
export const AVATAR_KEYS = byPrefix("av-");
export const REWARD_KEYS = byPrefix("rw-");
export const BEHAVIOR_KEYS = byPrefix("bh-");
export const MASCOT_KEYS = byPrefix("mascot-");

/** Emojis historiques (sélecteur, contenu de départ, serveur) → illustration la plus proche. */
export const LEGACY: Readonly<Record<string, string>> = {
  // Animaux du sélecteur historique
  "🦊": "av-fox", "🐯": "av-tiger", "🐅": "av-tiger", "🐼": "av-panda", "🦄": "av-unicorn", "🐸": "av-frog", "🦁": "av-lion",
  "🐨": "av-koala", "🐰": "av-rabbit", "🐇": "av-rabbit", "🐶": "av-dog", "🐕": "av-dog", "🐱": "av-cat", "🐈": "av-cat",
  "🐲": "av-dragon", "🐉": "av-dragon", "🦖": "av-dino", "🦕": "av-dino", "🐙": "av-octopus", "🦉": "av-owl",
  "🐧": "av-penguin", "🐻": "av-bear", "🤖": "av-robot", "🚀": "av-astronaut", "🧑‍🚀": "av-astronaut",
  // Récompenses
  "🎮": "rw-controller", "🕹️": "rw-controller", "💎": "rw-gamecoins", "⛏️": "rw-gamecoins", "🦙": "rw-gamecoins",
  "🍿": "rw-movie", "🎬": "rw-movie", "🍕": "rw-pizza", "🎁": "rw-gift", "🧩": "rw-blocks", "🧱": "rw-blocks",
  "🚲": "rw-bike", "⚽": "rw-park", "🌳": "rw-park", "🍦": "rw-icecream", "🎂": "rw-cake", "🎟️": "rw-ticket",
  "🎫": "rw-ticket", "💻": "rw-tablet", "📖": "rw-book", "⛺": "rw-sleepover",
  // Comportements
  "⭐": "bh-star", "🌟": "bh-star", "💛": "bh-heart", "❤️": "bh-heart", "👍": "bh-thumb", "🧹": "bh-broom", "🧦": "bh-broom",
  "📚": "bh-homework", "📝": "bh-homework", "🦷": "bh-tooth", "🪥": "bh-tooth", "😴": "bh-bed", "🛏️": "bh-bed",
  "🙊": "bh-shout", "📣": "bh-shout", "🥊": "bh-fight", "🍽️": "bh-plate", "🥦": "bh-plate", "📱": "bh-screen",
  "⏰": "bh-clock", "🤝": "bh-hands", "🛁": "bh-hands", "🙉": "bh-noise", "🔊": "bh-noise",
  // Événements générés par le serveur
  "🪙": "coin", "🏆": "mascot-cheer", "↩️": "coin", "😬": "mascot-sad",
};

const VS16 = /️/g;
const LEGACY_NORMALIZED: ReadonlyMap<string, string> = new Map(Object.entries(LEGACY).map(([e, k]) => [e.replace(VS16, ""), k]));

export const artValue = (key: string): string => `${ART_PREFIX}${key}`;

/** Clé d'illustration d'une valeur stockée, ou null si elle s'affiche en emoji. */
export function artKey(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith(ART_PREFIX)) {
    const key = value.slice(ART_PREFIX.length);
    return Object.hasOwn(ART_SRC, key) ? key : null;
  }
  return LEGACY_NORMALIZED.get(value.replace(VS16, "")) ?? null; // Map : pas de piège « toString »
}

export type ResolvedArt = { src: string; key: string } | { emoji: string };

export function resolveArt(value: string | null | undefined): ResolvedArt {
  const key = artKey(value);
  const src = key ? ART_SRC[key] : undefined;
  if (key && src) return { src, key };
  if (!value || value.startsWith(ART_PREFIX)) return { emoji: FALLBACK_EMOJI };
  return { emoji: value };
}

/** Texte lisible pour un toast, un title ou un alt : libellé de l'illustration, sinon l'emoji tel quel. */
export function artLabel(value: string | null | undefined): string {
  const key = artKey(value);
  if (key) return ART_LABELS[key] ?? key;
  if (!value || value.startsWith(ART_PREFIX)) return FALLBACK_EMOJI;
  return value;
}

/** Les teintes d'un enfant, en variables CSS : sa couleur, l'aplat de ses cartes et le fond de sa tablette. */
export const kidTint = (hex: string): Record<string, string> => ({ "--kid": hex, "--kid-soft": pastel(hex, 0.62), "--kid-wash": pastel(hex, 0.84) });

/** Fond pastel tiré d'une couleur #rrggbb (mélange avec du blanc). */
export function pastel(hex: string, whiteRatio = 0.82): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#F1ECFF";
  const n = parseInt(m[1] as string, 16);
  const mix = (c: number) => Math.round(c + (255 - c) * whiteRatio);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix) as [number, number, number];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
