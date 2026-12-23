/** Commandes tactiles et clavier communes aux mondes en 3D. */
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { pad, resetPad } from "./scene/game";

/** Touches du clavier, par position : ZQSD sur un clavier français, flèches partout. */
const AXES: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

export function useKeyboard(): void {
  useEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const sum = [...held].reduce<[number, number]>(([x, y], code) => { const [dx, dy] = AXES[code] ?? [0, 0]; return [x + dx, y + dy]; }, [0, 0]);
      const len = Math.max(1, Math.hypot(...sum));
      pad.x = sum[0] / len;
      pad.y = sum[1] / len;
    };
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.code === "Space" || e.code === "Enter")) return;
      if (e.code === "Space") pad.jump = !e.repeat || pad.jump;
      else if (e.code === "KeyE" || e.code === "Enter") pad.hit = true;
      else if (AXES[e.code]) { held.add(e.code); steer(); }
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { if (held.delete(e.code)) steer(); };
    const blur = () => { held.clear(); steer(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); resetPad(); };
  }, []);
}

const STICK = 52;
/** Manette : le pouce tire le bouton, le héros suit. */
export function Stick() {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - box.left - box.width / 2, dy = e.clientY - box.top - box.height / 2, k = Math.min(1, STICK / (Math.hypot(dx, dy) || 1));
    setKnob({ x: dx * k, y: dy * k });
    pad.x = (dx * k) / STICK;
    pad.y = -(dy * k) / STICK;
  };
  const drop = () => { setKnob({ x: 0, y: 0 }); pad.x = pad.y = 0; };
  return (
    <div className="w-stick" data-testid="stick" aria-hidden="true" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drag(e); }}
      onPointerMove={(e) => { if (e.buttons > 0) drag(e); }} onPointerUp={drop} onPointerCancel={drop}>
      <i style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}

/** Glisser le doigt sur le paysage fait tourner la caméra autour du héros. */
export function LookPad() {
  const last = useRef<{ id: number; x: number; y: number } | null>(null);
  const drag = (e: PointerEvent) => {
    if (last.current?.id !== e.pointerId) return;
    pad.turn += (e.clientX - last.current.x) * 0.006;
    pad.tilt += (e.clientY - last.current.y) * 0.004;
    last.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const drop = () => { last.current = null; };
  return (
    <div className="w-look" data-testid="look" aria-hidden="true" onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); last.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
      onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />
  );
}

/** Icônes dessinées d'un trait, lisibles sur les boutons ronds. */
export const JUMP = "M12 4l7 8h-4v7H9v-7H5z";
export const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
/** Appui immédiat au doigt ; le clic seul reste pour le clavier et les lecteurs d'écran. */
export const press = (key: "jump" | "hit") => ({ onPointerDown: () => { pad[key] = true; }, onClick: (e: { detail: number }) => { if (e.detail === 0) pad[key] = true; } });
