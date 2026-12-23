/** Bulle de dialogue : texte, question rappelée après une erreur, réponses, et réécoute. */
import { NAMES } from "./missions";
import { pick } from "./link";
import type { Line } from "./quest";
import { say } from "./voice";

export function Speech({ line }: { line: Line }) {
  return (
    <div className="st-speech" role="dialog" aria-label={NAMES[line.who]}>
      <header>
        <strong>{NAMES[line.who]}</strong>
        <button type="button" className="st-again" onClick={() => say(line.voice, line.who)}>Réécouter</button>
      </header>
      <p>{line.text}</p>
      {line.recall && <p className="st-recall">{line.recall}</p>}
      <div className="st-choices">
        {line.choices.map(({ label, act }) => <button key={label} type="button" className="btn gold" onClick={() => pick(act)}>{label}</button>)}
      </div>
    </div>
  );
}
