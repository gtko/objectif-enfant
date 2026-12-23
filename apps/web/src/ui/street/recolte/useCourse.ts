/** Déroule un mini-cours image par image, et fait dire chaque phrase au bon moment. */
import { useCallback, useEffect, useRef, useState } from "react";
import { hush, say } from "../voice";
import { type Beat, lastsOf, type Scene, sceneAt } from "./course";
import { tick } from "./noise";

/** Phrase d'un cours, dite par le conteur. */
export const tell = (id: string): void => say(`cours-${id}`, "conteur");

export function useCourse(beats: readonly Beat[]): { scene: Scene; /** De 0 à 1. */ share: number; over: boolean; playing: boolean; toggle: () => void; restart: () => void; skip: () => void } {
  const [clock, setClock] = useState(0), [playing, setPlaying] = useState(true), told = useRef(-1), end = lastsOf(beats), scene = sceneAt(beats, clock), over = clock >= end;
  useEffect(() => {
    if (!playing || over) return;
    let frame = 0, last = 0;
    const run = (time: number): void => {
      frame = requestAnimationFrame(run);
      const dt = last ? Math.min(0.1, (time - last) / 1000) : 0;
      last = time;
      setClock((now) => Math.min(end, now + dt));
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [playing, over, end]);
  const id = beats[scene.beat]?.id;
  useEffect(() => {
    if (!playing || !id || told.current === scene.beat) return;
    told.current = scene.beat;
    tell(id);
  }, [playing, id, scene.beat]);
  const beads = scene.board.map((r) => `${r.fives}${r.ones}`).join(), heard = useRef(beads);
  useEffect(() => {
    if (heard.current !== beads && scene.finger) tick("boule", 0.4);
    heard.current = beads;
  }, [beads, scene.finger]);
  const restart = useCallback(() => { told.current = -1; setClock(0); setPlaying(true); }, []);
  /** En reprenant après une pause, on redit la phrase depuis son début. */
  const toggle = (): void => {
    if (playing) hush();
    else { told.current = -1; setClock(lastsOf(beats.slice(0, scene.beat))); }
    setPlaying(!playing);
  };
  return { scene, share: clock / end, over, playing, toggle, restart, skip: () => { hush(); setClock(end); } };
}
