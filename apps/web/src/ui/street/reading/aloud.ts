/** Lit une consigne à voix haute : l'enregistrement s'il existe, sinon la voix française de l'appareil. */
import { hush, say } from "../voice";
import { isRecorded } from "./beats";

/** Le nom de l'enregistrement d'une consigne ; le compte (« 2 sur 5 ») change tout le temps et n'en fait pas partie. */
export const goalFile = (text: string): string => `but-${text.replace(/ : \d+ sur \d+$/, "").toLowerCase().normalize("NFD").replace(/œ/g, "oe").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
/** La partie enregistrée, puis le compte. */
export const goalParts = (text: string): readonly [string, string] => { const count = / : \d+ sur \d+$/.exec(text)?.[0] ?? ""; return [text.slice(0, text.length - count.length), count]; };

export function readAloud(text: string): void {
  const file = goalFile(text);
  if (isRecorded(file)) { say(file, "conteur"); return; }
  hush();
  if (typeof speechSynthesis === "undefined") return;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("fr")), words = new SpeechSynthesisUtterance(text);
  words.lang = "fr-FR";
  words.rate = 0.9;
  // Une voix installée sur l'appareil d'abord : rien ne part sur Internet.
  words.voice = voices.find((v) => v.localService) ?? voices[0] ?? null;
  speechSynthesis.cancel();
  speechSynthesis.speak(words);
}
