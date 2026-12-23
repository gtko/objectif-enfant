/** L'écran de pêche : on patiente, on tire quand le flotteur plonge, puis on ramène le poisson en comptant sur le boulier. */
import { type ReactNode, useState } from "react";
import type { Level } from "../missions";
import { Abacus } from "./AbacusBoard";
import { type Board, boardOf, touch, valueOf } from "./abacus";
import { Course, HelpButton } from "./CoursePanel";
import { type Biome, fishOf } from "./catalogue";
import { seen, type Topic, topicOf } from "./course";
import { type Catch, castLine, easiest, hook, type Note, reel } from "./fishing";
import { tick } from "./noise";
import { type Roll, rodsFor, startOf, wordsOf } from "./sums";
import { useCatch } from "./useCatch";
import "./recolte.css";

/** Ce que l'enfant rapporte. */
export interface Haul { fish: string; cm: number; stars: number }
export interface FishingProps {
  grade: Level; biome: Biome; /** Niveau du héros. */ level: number;
  /** Fin de la partie : le poisson pris, ou `null` si l'enfant s'arrête. */
  onEnd: (haul: Haul | null) => void;
  /** À chaque image, pour animer la ligne en 3D ; `null` quand l'écran se ferme. */
  onChange?: (c: Catch | null) => void;
  /** Hasard, à fixer pour les essais. */
  roll?: Roll;
}
const TIPS = ["Une boule du bas vaut 1, une boule du haut vaut 5.", "Une boule compte quand elle touche la barre du milieu.", "Dix unités, c'est une dizaine : pousse une boule sur la tige d'à côté.", "Un bon pêcheur sait attendre sans bruit."];
const WORDS: Readonly<Record<Exclude<Note, null>, string>> = {
  early: "Trop tôt ! Le poisson s'est écarté, il va revenir.", late: "Il a lâché ! Il revient, tiens-toi prêt.", small: "Pas encore : il faut un nombre plus grand.", big: "Pas encore : il faut un nombre plus petit.", right: "Bravo, il se rapproche !",
};
const roman = (n: number): string => `${n} étoile${n > 1 ? "s" : ""} sur 3`;

/** L'eau vue de côté : le flotteur, puis l'ombre du poisson qui se rapproche de la rive. */
function Water({ c }: { c: Catch }) {
  const far = c.stage === "pull" ? 78 - (c.done / c.total) * 58 : 78;
  return (
    <div className={`rf-water ${c.stage}`} aria-hidden="true">
      <i className="rf-line" style={{ width: `${far}%` }} />
      <i className="rf-float" style={{ left: `${far}%` }}><b /></i>
      {c.stage === "pull" && <img className="rf-shadow" style={{ left: `${far}%` }} src={`/rue/objets/${c.fish}.webp`} alt="" />}
    </div>
  );
}
function Wait({ c, onHook }: { c: Catch; onHook: () => void }) {
  const biting = c.stage === "bite";
  return (
    <>
      <p className="rf-say" role="status">{biting ? "Ça mord ! Tire !" : c.note && c.note !== "right" ? WORDS[c.note] : c.stage === "nibble" ? "Une petite touche… attends encore." : "Attends que le flotteur plonge."}</p>
      <button type="button" className={`btn gold rf-pull${biting ? " now" : ""}`} onPointerDown={onHook} onClick={(e) => { if (e.detail === 0) onHook(); }}>Tirer !</button>
      <p className="rf-tip">{TIPS[c.fish.length % TIPS.length]}</p>
    </>
  );
}
/** Un calcul. Recréé à chaque nouveau calcul : le premier nombre est déjà posé sur le boulier. */
function Count({ c, grade, onTry }: { c: Catch; grade: Level; onTry: (value: number) => void }) {
  const sum = c.sum, start = sum ? startOf(sum) : 0, [board, setBoard] = useState<Board>(() => boardOf(start, rodsFor(grade)));
  if (!sum) return null;
  const help = c.tries >= 2 ? "Bouge les boules qui brillent." : c.note && c.note !== "early" && c.note !== "late" ? WORDS[c.note] : start > 0 ? `${start} est déjà posé. À toi !` : "Pose le résultat sur le boulier.";
  return (
    <>
      <p className="rf-sum" data-testid="sum">{wordsOf(sum)} <span>= ?</span></p>
      <p className="rf-say" role="status">{help}</p>
      <Abacus board={board} goal={c.tries >= 2 ? sum.answer : null} onTouch={([rod, row, bead]) => { tick("boule", 0.5); setBoard(touch(board, rod, row, bead)); }} />
      <div className="rf-row">
        <button type="button" className="btn" onClick={() => setBoard(boardOf(start, rodsFor(grade)))}>Recommencer</button>
        <button type="button" className="btn gold" onClick={() => onTry(valueOf(board))}>C'est {valueOf(board)} !</button>
      </div>
    </>
  );
}
function Won({ c, onEnd }: { c: Catch; onEnd: FishingProps["onEnd"] }) {
  const fish = fishOf(c.fish);
  return (
    <div className="rf-won">
      <img src={`/rue/objets/${c.fish}.webp`} alt="" width={192} height={192} />
      <h2>{fish?.name} de {c.cm} cm</h2>
      <p className="rf-stars" role="img" aria-label={roman(c.stars)}>{[1, 2, 3].map((n) => <i key={n} className={n <= c.stars ? "on" : ""} />)}</p>
      <p>{fish?.note}</p>
      <button type="button" className="btn gold" onClick={() => onEnd({ fish: c.fish, cm: c.cm, stars: c.stars })}>Dans le sac !</button>
    </div>
  );
}
const Card = ({ biome, stage = "", onQuit, help, busy = false, children }: { biome: Biome; stage?: string; onQuit?: () => void; help?: ReactNode; busy?: boolean; children: ReactNode }) => (
  <section className={`rf-card ${biome} ${stage}`} role="dialog" aria-label="Pêche" inert={busy}>
    {onQuit && <div className="rf-top">{help}<button type="button" className="rf-quit" onClick={onQuit}>Arrêter</button></div>}
    {children}
  </section>
);

export function Fishing({ grade, biome, level, onEnd, onChange, roll = Math.random }: FishingProps) {
  // La première fois, le cours du boulier s'ouvre tout seul ; ensuite, avec le bouton « ? ».
  const [course, setCourse] = useState<Topic | null>(() => (level >= easiest(biome) && !seen("boulier") ? "boulier" : null));
  const { now: c, move } = useCatch(() => castLine(biome, level, roll), roll, onChange, course !== null), quit = (): void => onEnd(null);
  if (!c) return <Card biome={biome} onQuit={quit}><p className="rf-say">Les poissons d'ici sont trop forts pour l'instant. Reviens au niveau {easiest(biome)} !</p></Card>;
  if (c.stage === "won") return <Card biome={biome} stage="won"><Won c={c} onEnd={onEnd} /></Card>;
  const topic = c.sum ? topicOf(c.sum.op) : "boulier";
  return (
    <>
      <Card biome={biome} stage={c.stage} onQuit={quit} busy={course !== null} help={<HelpButton fresh={!seen(topic)} onOpen={() => setCourse(topic)} />}>
        <Water c={c} />
        {c.stage === "pull" ? <Count key={c.done} c={c} grade={grade} onTry={(value) => move((now) => reel(now, value, grade, roll))} /> : <Wait c={c} onHook={() => move((now) => hook(now, grade, roll))} />}
      </Card>
      {course && <Course topic={course} grade={grade} onEnd={() => setCourse(null)} />}
    </>
  );
}
