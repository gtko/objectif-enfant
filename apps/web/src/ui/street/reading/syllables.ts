/** Découpe un mot français en syllabes et en graphèmes (les lettres qui font un seul son), avec ses lettres muettes. Méthode syllabique : on montre ce qui se voit. */
export type Kind = "vowel" | "sound" | "mute";
export interface Grapheme { text: string; kind: Kind }
export type Syllable = readonly Grapheme[];

const VOWELS = "aàâäeéèêëiîïoôöuùûüyœæ", SOFT = "eéèêëiîïy";
const is = (set: string, letter: string | undefined): boolean => letter !== undefined && letter !== "" && set.includes(letter);
/** Mots qui ne suivent pas les règles : « | » entre les syllabes, espace entre les graphèmes, « _ » devant ce qui est muet. */
const ODD: Readonly<Record<string, string>> = {
  monsieur: "m on|s i eu _r", femme: "f e|mm _e", oui: "ou i", ouest: "ou e s t", ouais: "ou ai _s", est: "est", et: "et", sept: "s e _p t", huit: "_h ui t", hui: "_h ui", dix: "d i x", six: "s i x", eut: "eu _t", eu: "eu", net: "n e t", chut: "ch u t", exact: "e x|a c t", correct: "c o|rr e c t", sud: "s u d",
  hier: "_h i e r", mer: "m e r", fer: "f e r", fier: "f i e r", hiver: "_h i|v e r", super: "s u|p e r", cher: "ch e r", ver: "v e r", amer: "a|m e r", enfer: "en|f e r", hip: "h i p", hop: "h o p", cap: "c a p", stop: "s t o p", gentil: "g en|t i _l", outil: "ou|t i _l", fils: "f i _l s", oasis: "o|a|s i s", idris: "i|d r i s", cactus: "c a c|t u s", as: "a _s", ours: "ou r s", mars: "m a r s", bus: "b u s", helas: "h é|l a s", sec: "s e c",
  oeil: "œ il", œil: "œ il", yeux: "y eu _x", village: "v i|ll a|g _e", villages: "v i|ll a|g _es", automne: "au|t o|_m n _e", aiguille: "ai|gu i|ll _e", miam: "m i a m", ding: "d i n g", hum: "_h u m", donc: "d on c", vingt: "v in _gt", longtemps: "l on _g|t em _ps", pontbrume: "p on _t|b r u|m _e", tabac: "t a|b a _c", second: "s e|c on _d", clef: "c l e _f", trop: "t r o _p", zut: "z u t", aïe: "a ï _e", déc: "d é c", gaz: "g a z", août: "_a oû t",
  pied: "p i e _d", pieds: "p i e _ds", assied: "a|ss i e _d", poêle: "p oê|l _e",
};
/** En fin de mot, « ent » s'entend dans ces mots et dans les adverbes en « ment » ; ailleurs, c'est la marque muette du verbe. */
const HEARD_ENT = /^(?:cent|vent|dent|lent|sent|talent|serpent|souvent|argent|content|absent|présent|accident|parent|client|patient|évident|(?:re|de|con|sou|par|inter|ob)?(?:tient|vient)|.*ment)$/;
const VERB_MENT = /^(?:aim|ferm|dorm|allum|calm|form|ram|sem)ent$/;

const TRIPLES = ["eau", "œu", "ain", "aim", "ein", "oin"], PAIRS = ["au", "ou", "où", "oû", "oi", "oî", "ai", "aî", "ei", "eu", "eû", "ui", "uî", "an", "am", "en", "em", "in", "im", "on", "om", "un", "um", "yn", "ym", "oo"];
const TWINS = ["ch", "ph", "th", "gn", "qu", "ck"], CLUSTER = /^(?:[bcdfgptv]r|[bcfgp]l)$/;

/** Une voyelle nasale (an, on, ain…) ne l'est plus devant une voyelle ou un second n ou m. */
const nasal = (found: string, next: string | undefined): boolean => !/[nm]$/.test(found) || !is(`${VOWELS}nmh`, next);
function vowelAt(word: string, i: number): string {
  const three = word.slice(i, i + 3), two = word.slice(i, i + 2);
  if (TRIPLES.includes(three) && nasal(three, word[i + 3])) return three;
  if (two === "œu") return two;
  // « ail », « eil », « ueil » : la voyelle d'un côté, le son « ill » de l'autre.
  if (/^(?:ue|a|e)il(?:l|s?$)/.test(word.slice(i))) return two === "ue" ? two : word.charAt(i);
  return PAIRS.includes(two) && nasal(two, word[i + 2]) ? two : word.slice(i, i + 1);
}
function soundAt(word: string, i: number): string {
  const two = word.slice(i, i + 2), letter = word.charAt(i), after = word[i + 2];
  if (TWINS.includes(two)) return two;
  if (letter === word[i + 1]) return two === "cc" && is(SOFT, after) ? letter : two;
  if (two === "gu" && is(SOFT, after)) return two;
  if (two === "ge" && is("aoâô", after)) return two;
  return two === "sc" && is(SOFT, after) ? two : letter;
}
/** « il » et « ill » après une voyelle font un seul son : soleil, paille. */
const yod = (word: string, i: number, last: Grapheme | undefined): string => {
  if (last?.kind !== "vowel" || word[i] !== "i" || word[i + 1] !== "l") return "";
  if (word[i + 2] === "l") return "ill";
  return /^ils?$/.test(word.slice(i)) ? "il" : "";
};

/** Ce qui se tait au bout du mot. */
function tailOf(word: string): number {
  if (/ent$/.test(word) && (VERB_MENT.test(word) || !HEARD_ENT.test(word))) return word.length - 3;
  if (/^(?:l|d|m|t|s|c)es$|(?:er|ez|et)$/.test(word)) return word.length;
  const plural = word.replace(/s$/, ""), shut = /(?:[^aeiouyéèêàâîôûœ]|[aoe]u|[aeo]i|[iuyé]|gu|qu)e$/.test(plural) && plural.length > 2 ? 1 : 0;
  if (shut) return plural.length - 1;
  const bare = plural.replace(/(?:[tdxpzg]|(?<=[nr])c|(?<=[oa])cs)$/, "");
  return bare.length > 1 || plural.length > 1 ? Math.max(1, bare.length) : word.length;
}
/** « er », « ez », « et » au bout d'un mot, « es » des petits mots : une seule voyelle. */
const endVowel = (word: string, i: number): string => (/^(?:er|ez|et)$/.test(word.slice(i)) && i > 0 || /^[ldmtsc]es$/.test(word) && i === 1 ? word.slice(i) : "");

/** Le « h » qui ne sert à rien, et le « p » de « compter ». */
const silent = (word: string, i: number, last: Grapheme | undefined): boolean => (word[i] === "h" ? !/[cpt]/.test(word[i - 1] ?? "") : word[i] === "p" && last?.text === "om" && word[i + 1] === "t");
function nextOf(word: string, i: number, last: Grapheme | undefined): Grapheme {
  if (silent(word, i, last)) return { text: word.charAt(i), kind: "mute" };
  const slide = yod(word, i, last), glide = word[i] === "y" && last?.kind === "vowel" && is(VOWELS, word[i + 1]);
  if (slide || glide || !is(VOWELS, word[i])) return { text: slide || soundAt(word, i), kind: "sound" };
  return { text: endVowel(word, i) || vowelAt(word, i), kind: "vowel" };
}
function graphemes(word: string): Grapheme[] {
  const found: Grapheme[] = [], end = tailOf(word);
  for (let i = 0; i < end;) {
    const { text, kind } = nextOf(word, i, found.at(-1)), kept = text.slice(0, end - i);
    found.push({ text: kept, kind });
    i += kept.length;
  }
  if (end < word.length) found.push({ text: word.slice(end), kind: "mute" });
  return found;
}
/** La lettre d'un son, doublée ou non. */
const single = (g: Grapheme | undefined): string => (g?.text ?? "").replace(/^(.)\1$/, "$1");
/** Un « i » collé à la voyelle qui suit glisse avec elle : pied, bien, potion ; pas dans « crier ». */
const slides = (list: readonly Grapheme[], i: number): boolean => list[i]?.text === "i" && list[i + 1]?.kind === "vowel" && !CLUSTER.test(single(list[i - 2]) + single(list[i - 1]));
/** Le « e » muet porte quand même la dernière syllabe écrite : lu-ne. */
const carries = (list: readonly Grapheme[], i: number): boolean => { const g = list[i]; return g?.kind === "vowel" && !slides(list, i) || g?.kind === "mute" && g.text.startsWith("e") && list[i - 1]?.kind === "sound" && list.slice(0, i).some((p) => p.kind === "vowel"); };

function group(list: readonly Grapheme[]): Syllable[] {
  const hearts = list.flatMap((_, i) => (carries(list, i) ? [i] : [])), cuts: number[] = [];
  hearts.slice(1).forEach((heart, n) => {
    const from = (hearts[n] ?? 0) + 1, between = heart - from;
    const pair = single(list[heart - 2]) + single(list[heart - 1]), start = slides(list, heart - 1) ? heart - 2 : heart - 1;
    cuts.push(Math.max(from, between === 0 ? heart : CLUSTER.test(pair) ? heart - 2 : start));
  });
  return [0, ...cuts].map((from, i) => list.slice(from, cuts[i] ?? list.length)).filter((s) => s.length > 0);
}
const spelt = (rule: string): Syllable[] => rule.split("|").map((part) => part.split(" ").map((text): Grapheme => (text.startsWith("_") ? { text: text.slice(1), kind: "mute" } : { text, kind: is(VOWELS, text[0]) ? "vowel" : "sound" })));

/** Remet les majuscules du texte d'origine. */
function dressed(parts: readonly Syllable[], word: string): Syllable[] {
  let at = 0;
  return parts.map((part) => part.map(({ text, kind }) => ({ kind, text: word.slice(at, (at += text.length)) })));
}
export function syllables(word: string): Syllable[] {
  const low = word.toLowerCase();
  return dressed(ODD[low] ? spelt(ODD[low]) : group(graphemes(low)), word);
}
/** Un morceau de phrase entre deux espaces : lettres d'un côté, chiffres et ponctuation de l'autre. */
export const cut = (chunk: string): Syllable[] => (chunk.match(/[a-zà-öø-ÿœæ]+|[^a-zà-öø-ÿœæ]+/gi) ?? []).flatMap((piece) => (/^[a-zà-öø-ÿœæ]/i.test(piece) ? syllables(piece) : [[{ text: piece, kind: "sound" as const }]]));
