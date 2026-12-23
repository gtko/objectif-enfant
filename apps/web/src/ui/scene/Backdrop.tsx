import { useEffect, useRef, useState } from "react";
import "./backdrop.css";
import { setHud } from "./game";

const reduced = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Décor 3D plein écran derrière l'application. three.js est chargé à part, après l'écran ;
 * sans WebGL (ou si le chargement échoue), le ciel dégradé de `backdrop.css` reste en place.
 */
export function Backdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    import("./stage").then(({ startStage }) => {
      if (gone || !canvas.current) return;
      stop = startStage(canvas.current, { hour: new Date().getHours(), still: reduced() });
      setReady(true);
    }).catch(() => setHud({ status: "failed" }));
    return () => { gone = true; stop?.(); };
  }, []);
  return (
    <div className="scene" aria-hidden="true">
      <canvas ref={canvas} className={ready ? "on" : ""} />
    </div>
  );
}
