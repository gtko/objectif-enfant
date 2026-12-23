import { type PointerEvent, useEffect, useRef, useState } from "react";
import type { Hero } from "../data/types";
import { celebrate } from "../ui/components";
import { heroSheet } from "../ui/hero";
import { type Door, onCue, pad, resetPad, setAvatar, useHud } from "../ui/scene/game";
import { muted, playCue, setMuted } from "../ui/scene/sound";
import "./world.css";

const DOOR_WORDS: Readonly<Record<Door, string>> = { home: "Entrer au château", shop: "Voir le marchand", history: "Lire mon histoire", hero: "Aller au camp" };
/** Touches du clavier, par position : ZQSD sur un clavier français, flèches partout. */
const AXES: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

function useKeyboard(): void {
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
function Stick() {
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
function LookPad() {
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
const JUMP = "M12 4l7 8h-4v7H9v-7H5z";
const SWORD = "M20 3l-1 5-8.5 8.5 1.5 1.5-1.5 1.5-2.2-2.2L5 20.6 3.4 19l3.3-3.3-2.2-2.2L6 12l1.5 1.5L16 5z";
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
/** Appui immédiat au doigt ; le clic seul reste pour le clavier et les lecteurs d'écran. */
const press = (key: "jump" | "hit") => ({ onPointerDown: () => { pad[key] = true; }, onClick: (e: { detail: number }) => { if (e.detail === 0) pad[key] = true; } });

export interface KidWorldProps { hero: Hero | null; xp: number; onEnter: (door: Door) => void }

/** L'onglet « Aventure » : le héros de l'enfant se promène dans la vallée. Les cristaux sont un jeu, ils ne donnent jamais de points. */
export function KidWorld({ hero, xp, onEnter }: KidWorldProps) {
  const hud = useHud();
  const [quiet, setQuiet] = useState(muted);
  const [hint, setHint] = useState(true);
  useKeyboard();
  const kind = hero?.kind ?? "knight";
  useEffect(() => setAvatar({ kind, stage: heroSheet(kind, xp).stage }), [kind, xp]);
  useEffect(() => onCue((cue) => {
    playCue(cue);
    if (cue === "gem" || cue === "pop") setHint(false);
    if (cue === "all") celebrate();
  }), []);
  useEffect(() => {
    document.body.classList.add("w-on");
    return () => document.body.classList.remove("w-on");
  }, []);

  if (hud.status === "failed") {
    return (
      <section className="k-section" aria-label="Aventure">
        <h2>La vallée se cache</h2>
        <p>Cet appareil ne sait pas afficher le monde en 3D. Tes missions et la boutique marchent quand même.</p>
        <button type="button" className="btn gold block" onClick={() => onEnter("home")}>Voir mes missions</button>
      </section>
    );
  }
  const complete = hud.gemsMax > 0 && hud.gems === hud.gemsMax && hud.chests === hud.chestsMax;
  return (
    <section className="w-game" aria-label="Aventure">
      <LookPad />
      <div className="w-score">
        <span aria-label={`Cristaux : ${hud.gems} sur ${hud.gemsMax}`}><i className="w-gem" />{hud.gems}<small>/{hud.gemsMax}</small></span>
        <span aria-label={`Coffres : ${hud.chests} sur ${hud.chestsMax}`}><i className="w-chest" />{hud.chests}<small>/{hud.chestsMax}</small></span>
        <span aria-label={`Monstres chassés : ${hud.pops}`}><i className="w-foe" />{hud.pops}</span>
        <button type="button" aria-pressed={!quiet} onClick={() => { setMuted(!quiet); setQuiet(!quiet); }}>{quiet ? "Son coupé" : "Son"}</button>
      </div>
      {hud.status === "loading" && <p className="w-note">La vallée se réveille…</p>}
      {hud.status === "ready" && hint && <p className="w-note">Attrape les cristaux et trouve les {hud.chestsMax} coffres !</p>}
      {complete && <p className="w-note" role="status">Bravo, tu as tout trouvé ! De nouveaux cristaux t'attendent demain.</p>}
      {hud.door && <button type="button" className="btn gold w-door" onClick={() => onEnter(hud.door as Door)}>{DOOR_WORDS[hud.door]}</button>}
      {!hero && !hud.door && <button type="button" className="btn gold w-door" onClick={() => onEnter("hero")}>Choisir mon héros</button>}
      <Stick />
      <div className="w-actions">
        <button type="button" className="w-hit" aria-label="Frapper" {...press("hit")}><Icon d={SWORD} /></button>
        <button type="button" className="w-jump" aria-label="Sauter" {...press("jump")}><Icon d={JUMP} /></button>
      </div>
    </section>
  );
}
