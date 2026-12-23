/** Fait avancer une partie de pêche image par image ; React n'est prévenu que si quelque chose change à l'écran. `paused` arrête le temps, le poisson attend. */
import { useCallback, useEffect, useRef, useState } from "react";
import { type Catch, tickLine } from "./fishing";
import { tick } from "./noise";
import type { Roll } from "./sums";

function hear(before: Catch, after: Catch): void {
  if (before.stage === after.stage) return;
  if (after.stage === "nibble") tick("touche", 0.4);
  if (after.stage === "bite") tick("plouf", 0.8);
  if (after.stage === "won") tick("prise", 0.7);
}
export function useCatch(first: () => Catch | null, roll: Roll, onChange?: (c: Catch | null) => void, paused = false): { now: Catch | null; move: (step: (c: Catch) => Catch) => Catch | null } {
  const [now, setNow] = useState(first), live = useRef(now), told = useRef(onChange), still = useRef(paused);
  told.current = onChange;
  still.current = paused;
  const move = useCallback((step: (c: Catch) => Catch): Catch | null => {
    const before = live.current;
    if (!before) return null;
    const after = step(before);
    live.current = after;
    hear(before, after);
    if (after.stage !== before.stage || after.note !== before.note || after.done !== before.done || after.tries !== before.tries) setNow(after);
    told.current?.(after);
    return after;
  }, []);
  useEffect(() => {
    let frame = 0, last = 0;
    const run = (time: number): void => {
      frame = requestAnimationFrame(run);
      const dt = last ? Math.min(0.1, (time - last) / 1000) : 0;
      last = time;
      move((c) => (still.current ? c : tickLine(c, dt, roll)));
    };
    frame = requestAnimationFrame(run);
    return () => { cancelAnimationFrame(frame); told.current?.(null); };
  }, [move, roll]);
  return { now, move };
}
