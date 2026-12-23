/** Une phrase à lire en l'écoutant : chaque syllabe s'allume quand elle est dite. Toucher un mot le fait répéter. */
import { useEffect, useMemo, useRef } from "react";
import type { Level } from "../missions";
import { heardOf, repeat } from "../voice";
import { isSaid, spansOf, type Span } from "./beats";
import { cut, type Syllable } from "./syllables";

interface Piece { syllable: Syllable; from: number; to: number; /** Numéro dans la phrase, pour alterner les couleurs. */ rank: number }
interface Word { pieces: Piece[]; span: Span | null }

/** Partage la durée d'un mot entre ses syllabes, selon leurs lettres qui s'entendent. */
export function score(text: string, file: string): Word[] {
  const chunks = text.split(/\s+/).filter(Boolean), spans = spansOf(file, chunks);
  let nth = 0, rank = 0;
  return chunks.map((chunk) => {
    const span = isSaid(chunk) ? (spans[nth++] ?? null) : null, parts = cut(chunk), heavy = parts.map((s) => s.reduce((sum, g) => sum + (g.kind === "mute" ? 0.2 : 1), 0)), all = heavy.reduce((a, b) => a + b, 0) || 1;
    let done = 0;
    const pieces = parts.map((syllable, i): Piece => {
      const [from, to] = span ?? [Infinity, Infinity], start = from + ((to - from) * done) / all;
      done += heavy[i] ?? 0;
      return { syllable, from: span ? start : Infinity, to: span ? from + ((to - from) * done) / all : Infinity, rank: isSaid(syllable.map((g) => g.text).join("")) ? rank++ : -1 };
    });
    return { pieces, span };
  });
}
const Letters = ({ piece: { syllable, rank } }: { piece: Piece }) => (
  <span className={rank < 0 ? "st-sign" : rank % 2 ? "st-syl odd" : "st-syl"}>
    {syllable.map((g, i) => <i key={i} className={g.kind === "mute" ? "mute" : g.text.length > 1 && /\p{L}/u.test(g.text) ? "team" : undefined}>{g.text}</i>)}
  </span>
);

/** Au CP : syllabes en deux couleurs, sons à plusieurs lettres soulignés, lettres muettes en gris. Au CE1 : syllabes et muettes. Au collège : le fil de la voix seulement. */
export function Karaoke({ text, file, level }: { text: string; file: string; level: Level }) {
  const words = useMemo(() => score(text, file), [text, file]), line = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const pieces = words.flatMap((w) => w.pieces), shown = [...(line.current?.querySelectorAll<HTMLElement>(".st-syl, .st-sign") ?? [])];
    let frame = 0;
    const paint = (): void => {
      frame = requestAnimationFrame(paint);
      const now = heardOf(file);
      shown.forEach((el, i) => { const p = pieces[i], state = now === null || !p ? "" : now >= p.to ? "said" : now >= p.from ? "now" : "next"; if (el.dataset["at"] !== state) el.dataset["at"] = state; });
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [words, file]);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span ref={line} className={`st-read ${level}`} aria-hidden="true">
        {words.map(({ pieces, span }, i) => <span key={i} className="st-word" onClick={span ? () => repeat(file, span) : undefined}>{pieces.map((piece, n) => <Letters key={n} piece={piece} />)}</span>).flatMap((word, i) => (i ? [" ", word] : [word]))}
      </span>
    </>
  );
}
