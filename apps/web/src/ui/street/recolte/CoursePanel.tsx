/** Un mini-cours de calcul : une démonstration animée sur le vrai boulier, puis un essai. S'ouvre depuis n'importe quel écran de calcul avec le bouton « ? ». */
import { useEffect, useMemo, useState } from "react";
import type { Level } from "../missions";
import { hush } from "../voice";
import { Abacus } from "./AbacusBoard";
import { type Board, boardOf, touch, valueOf } from "./abacus";
import { type Beat, beatsOf, berriesOf, EXERCISES, type Heap, markSeen, RODS, TOPIC_NAMES, TOPIC_SIGNS, TOPICS, type Topic, TRAY } from "./course";
import { tick } from "./noise";
import { tell, useCourse } from "./useCourse";
import "./recolte.css";
import "./course.css";

/** Boules poussées avant de proposer de l'aide sans qu'on la demande. */
const LOST = 6;

/** Le bouton « ? ». `fresh` : l'enfant n'a jamais vu ce cours, le bouton se fait remarquer. */
export const HelpButton = ({ onOpen, fresh = false }: { onOpen: () => void; fresh?: boolean }) => (
  <button type="button" className={`rf-help${fresh ? " fresh" : ""}`} aria-label="Voir le cours" onClick={onOpen}>?</button>
);

function Tray({ heap }: { heap: Heap }) {
  return (
    <div className="rf-tray" aria-hidden="true">
      {berriesOf(heap).map((b, i) => <i key={i} className={`${b.second ? "second" : ""}${b.gone ? " gone" : ""}`} style={{ left: `${(b.x / TRAY) * 100}%`, top: `${b.y * 50}%` }} />)}
    </div>
  );
}
/** Pas de « : » ni de « ? » tout seul en début de ligne. */
const glued = (text: string): string => text.replace(/ ([:?!])/g, "\u00a0$1");
const nothing = (): void => undefined;

function Lesson({ beats, onDone }: { beats: readonly Beat[]; onDone: () => void }) {
  const { scene, share, over, playing, toggle, restart, skip } = useCourse(beats);
  useEffect(() => { if (over) onDone(); }, [over, onDone]);
  return (
    <>
      <p className="rf-told">{glued(beats[Math.min(scene.beat, beats.length - 1)]?.text ?? "")}</p>
      <div className={`rf-show${beats.some((b) => b.steps.some((s) => s.heap)) ? " tall" : ""}`}>
        {scene.heap && <Tray heap={scene.heap} />}
        <p className="rf-sum" data-testid="course-sum">{scene.sum}</p>
      </div>
      <div className={`rf-demo${scene.beam ? " beam" : ""}`} inert><Abacus board={scene.board} goal={null} onTouch={nothing} finger={scene.finger} /></div>
      <div className="rf-play">
        <div className="rf-share" aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></div>
        <div className="rf-row">
          <button type="button" className="btn" onClick={toggle}>{playing ? "Pause" : "Continuer"}</button>
          <button type="button" className="btn" onClick={restart}>Au début</button>
          <button type="button" className="btn gold" onClick={skip}>À moi !</button>
        </div>
      </div>
    </>
  );
}

function Practice({ topic, onAgain, onEnd }: { topic: Topic; onAgain: () => void; onEnd: () => void }) {
  const { id, text, sum, start, goal } = EXERCISES[topic], [board, setBoard] = useState<Board>(() => boardOf(start, RODS)), [moves, setMoves] = useState(0), [help, setHelp] = useState(false);
  const won = valueOf(board) === goal, lit = help || moves >= LOST;
  useEffect(() => { tell(id); }, [id]);
  useEffect(() => { if (won) { tell("bravo"); tick("prise", 0.6); } }, [won]);
  return (
    <>
      <p className="rf-told" role="status">{won ? "Bravo, tu as compris ! Tu peux revoir ce cours quand tu veux." : lit ? "Regarde bien, et bouge les boules qui brillent." : glued(text)}</p>
      <div className="rf-show"><p className="rf-sum" data-testid="course-sum">{topic === "boulier" ? sum : `${sum} = ${won ? goal : "?"}`}</p></div>
      <div className="rf-demo" inert={won}><Abacus board={board} goal={lit && !won ? goal : null} onTouch={([rod, row, bead]) => { tick("boule", 0.5); setMoves(moves + 1); setBoard(touch(board, rod, row, bead)); }} /></div>
      <div className="rf-play">
        <div className="rf-row">
          <button type="button" className="btn" onClick={onAgain}>Revoir le cours</button>
          {won ? <button type="button" className="btn gold" onClick={onEnd}>J'ai compris !</button> : <button type="button" className="btn" onClick={() => { setHelp(true); tell("aide"); }}>Aide-moi</button>}
        </div>
      </div>
    </>
  );
}

export interface CourseProps { /** Cours ouvert en premier ; l'enfant peut passer aux autres. */ topic: Topic; grade: Level; onEnd: () => void }
export function Course({ topic: first, grade, onEnd }: CourseProps) {
  const [topic, setTopic] = useState(first), [trying, setTrying] = useState(false), beats = useMemo(() => beatsOf(topic, grade), [topic, grade]);
  useEffect(() => { markSeen(topic); }, [topic]);
  useEffect(() => hush, []);
  const open = (next: Topic): void => { hush(); setTopic(next); setTrying(false); };
  return (
    <div className="rf-veil">
      <section className="rf-card rf-course" role="dialog" aria-modal="true" aria-label={`Mini-cours : ${TOPIC_NAMES[topic]}`}>
        <div className="rf-head">
          <div className="rf-tabs" role="tablist">
            {TOPICS.map((t) => <button key={t} type="button" role="tab" aria-selected={t === topic} aria-label={TOPIC_NAMES[t]} onClick={() => open(t)}><b aria-hidden="true">{TOPIC_SIGNS[t]}</b><span>{TOPIC_NAMES[t]}</span></button>)}
          </div>
          <button type="button" className="rf-quit" onClick={onEnd}>Fermer</button>
        </div>
        {trying ? <Practice key={topic} topic={topic} onAgain={() => open(topic)} onEnd={onEnd} /> : <Lesson key={topic} beats={beats} onDone={() => setTrying(true)} />}
      </section>
    </div>
  );
}
