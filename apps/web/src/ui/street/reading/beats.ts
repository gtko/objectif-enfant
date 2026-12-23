/** Le moment où chaque mot est prononcé, mesuré sur l'enregistrement. Quatre signes par mot : début puis durée, en cinquantièmes de seconde, en base 36. */
import beats from "./beats.json";
import { lengthOf } from "../voice";

export type Span = readonly [from: number, to: number];
const STEP = 50, SAID = /[a-zà-öø-ÿœæ\d]/i;

/** Un mot que l'on prononce ; la ponctuation seule ne compte pas. */
export const isSaid = (chunk: string): boolean => SAID.test(chunk);
const read = (code: string): Span[] => (code.match(/.{4}/g) ?? []).map((four) => { const from = parseInt(four.slice(0, 2), 36) / STEP; return [from, from + parseInt(four.slice(2), 36) / STEP]; });

/** Débuts et fins des mots de `text` dans l'enregistrement `file` ; à défaut de mesure, au prorata des lettres. */
export function spansOf(file: string, chunks: readonly string[]): Span[] {
  const said = chunks.filter(isSaid), known = read((beats as Readonly<Record<string, string>>)[file] ?? "");
  if (known.length === said.length) return known;
  const letters = said.reduce((sum, word) => sum + word.length + 1, 0), beat = (lengthOf(file) || letters * 0.075) / Math.max(1, letters);
  let at = 0;
  return said.map((word): Span => { const from = at * beat; at += word.length + 1; return [from, (at - 1) * beat]; });
}
export const isRecorded = (file: string): boolean => file in beats;
