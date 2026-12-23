/** Ouvre la petite vue 3D du héros dans une toile, et la referme avec l'écran. */
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import type { Look } from "./look";
import type { Scenery, Stand } from "./stand";

export interface StandView {
  canvas: RefObject<HTMLCanvasElement | null>; stand: Stand | null; /** Le héros est à l'écran. */ shown: boolean; /** La 3D ne marche pas ici : on choisit sans voir. */ failed: boolean;
  /** À poser sur la toile : glisser fait tourner le héros. */
  spin: { onPointerDown(e: PointerEvent): void; onPointerMove(e: PointerEvent): void; onPointerUp(): void; onPointerCancel(): void };
}
export function useStand(look: Look, cloth?: number, scenery?: () => Promise<Scenery>): StandView {
  const canvas = useRef<HTMLCanvasElement>(null), first = useRef({ look, scenery }), from = useRef<number | null>(null), [stand, setStand] = useState<Stand | null>(null), [shown, setShown] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false, open: Stand | null = null;
    const start = async (): Promise<void> => {
      const [{ openStand }, place] = await Promise.all([import("./stand"), first.current.scenery?.()]);
      if (gone || !canvas.current) return;
      open = await openStand(canvas.current, first.current.look, { ...(place ? { scenery: place } : {}), shown: () => { if (!gone) setShown(true); } });
      if (gone) open.stop(); else setStand(open);
    };
    start().catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; open?.stop(); };
  }, []);
  useEffect(() => { stand?.wear(look, cloth); }, [stand, look, cloth]);
  const drop = (): void => { from.current = null; };
  return {
    canvas, stand, shown, failed,
    spin: {
      onPointerDown: (e) => { from.current = e.clientX; },
      onPointerMove: (e) => { if (from.current === null) return; stand?.turn((e.clientX - from.current) * 0.012); from.current = e.clientX; },
      onPointerUp: drop, onPointerCancel: drop,
    },
  };
}
