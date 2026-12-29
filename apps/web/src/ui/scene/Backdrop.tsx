import { useEffect, useRef, useState } from "react";
import "./backdrop.css";
import { setHud } from "./game";
import { useInWorld } from "./store";

const reduced = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Décor 3D plein écran de l'écran « Aventure ». three.js n'est chargé qu'à la première visite, puis le décor reste prêt ;
 * sans WebGL (ou si le chargement échoue), le ciel dégradé de `backdrop.css` reste en place.
 */
export function Backdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const inWorld = useInWorld();
  const visited = useRef(false);
  visited.current ||= inWorld;
  const wanted = visited.current;
  useEffect(() => {
    if (!wanted) return;
    let stop: (() => void) | null = null;
    let gone = false;
    import("./stage").then(({ startStage }) => {
      if (gone || !canvas.current) return;
      stop = startStage(canvas.current, { hour: new Date().getHours(), still: reduced() });
      setReady(true);
    }).catch(() => setHud({ status: "failed" }));
    return () => { gone = true; stop?.(); };
  }, [wanted]);
  return (
    <div className={inWorld ? "scene shown" : "scene"} aria-hidden="true">
      <canvas ref={canvas} className={ready ? "on" : ""} />
    </div>
  );
}
