/** Pendant une cinématique : bandes noires, sous-titre et bouton pour passer. */
import { orders } from "./link";
import type { Level } from "./missions";
import { Karaoke } from "./reading/Karaoke";

export function Cinema({ text, voice, level }: { text: string; voice: string; level: Level }) {
  return (
    <div className="st-film">
      <button type="button" onClick={() => { orders.skip = true; }}>Passer</button>
      {text && <p key={text} role="status"><Karaoke text={text} file={voice} level={level} /></p>}
    </div>
  );
}
