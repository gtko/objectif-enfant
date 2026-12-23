/** Boussole et mini-carte : dessinées à chaque image d'après le monde 3D, sans repasser par React. */
import { useEffect, useRef } from "react";
import { Icon } from "../Pads";
import { bearing, onRadar } from "./guide";
import { radar } from "./link";
import type { Level } from "./missions";
import { goalFile, goalParts, readAloud } from "./reading/aloud";
import { Karaoke } from "./reading/Karaoke";

/** Un haut-parleur. */
const EAR = "M3 9v6h4l6 5V4L7 9H3zm13-1.5v9a5 5 0 0 0 0-9zm0-4v2.2a7 7 0 0 1 0 12.6v2.2a9 9 0 0 0 0-17z";
const DEG = 180 / Math.PI, RANGE = 26;
const steps = (metres: number): string => (metres < 2 ? "Tu y es !" : `${Math.round(metres)} pas`);

/** Aiguille dorée vers le but, et distance. */
function paintCompass(needle: HTMLElement, far: HTMLElement): void {
  const { hero, yaw, target, way } = radar;
  needle.style.opacity = target ? "1" : "0";
  if (!target || !way) { far.textContent = ""; return; }
  needle.style.transform = `rotate(${(bearing(hero, yaw, way) * DEG).toFixed(1)}deg)`;
  far.textContent = steps(Math.hypot(target.at.x - hero.x, target.at.z - hero.z));
}
type Pen = CanvasRenderingContext2D;
function dot(pen: Pen, p: { x: number; y: number }, r: number, fill: string): void {
  pen.beginPath();
  pen.arc(p.x, p.y, r, 0, Math.PI * 2);
  pen.fillStyle = fill;
  pen.fill();
  pen.lineWidth = 2;
  pen.strokeStyle = "#3b2414";
  pen.stroke();
}
function paintHouses(pen: Pen, half: number): void {
  const { hero, yaw, houses } = radar, k = half / RANGE;
  pen.save();
  pen.rotate(yaw);
  pen.scale(k, k);
  pen.translate(-hero.x, -hero.z);
  pen.fillStyle = "#e8d3a4";
  pen.fillRect(-5.4, -15, 10.8, 38);
  pen.beginPath();
  pen.arc(0, -24, 10.6, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = "#5fb6d8";
  pen.beginPath();
  pen.arc(0, -24, 2.2, 0, Math.PI * 2);
  pen.fill();
  for (const [x = 0, z = 0, turn = 0, w = 6, d = 6] of houses) {
    pen.save();
    pen.translate(x, z);
    pen.rotate(-turn / DEG);
    pen.fillStyle = "#b5532f";
    pen.fillRect(-w / 2, -d / 2, w, d);
    pen.fillStyle = "#c96a42";
    pen.fillRect(-w / 2, -d / 2, w, d / 2);
    pen.restore();
  }
  pen.restore();
}
function paintMap(pen: Pen, size: number): void {
  const half = size / 2, { hero, yaw, heading, folks, beasts, target } = radar, at = (p: { x: number; z: number }) => { const r = onRadar(hero, yaw, p, RANGE); return { x: r.x * half, y: r.y * half, edge: r.edge }; };
  pen.setTransform(1, 0, 0, 1, half, half);
  pen.save();
  pen.beginPath();
  pen.arc(0, 0, half, 0, Math.PI * 2);
  pen.clip();
  pen.fillStyle = "#8fae5a";
  pen.fillRect(-half, -half, size, size);
  if (Math.hypot(hero.x, hero.z) < 90) paintHouses(pen, half);
  for (const f of folks) { const p = at(f); if (!p.edge) dot(pen, p, 5, "#fff6e0"); }
  for (const b of beasts) dot(pen, at(b), 7, "#e2483c");
  pen.restore();
  if (target) dot(pen, at(target.at), 9, "#ffc93c");
  pen.save();
  pen.rotate(yaw + Math.PI - heading);
  pen.beginPath();
  pen.moveTo(0, -13);
  pen.lineTo(9, 10);
  pen.lineTo(0, 5);
  pen.lineTo(-9, 10);
  pen.closePath();
  pen.fillStyle = "#2f6fe0";
  pen.fill();
  pen.lineWidth = 2.5;
  pen.strokeStyle = "#fff";
  pen.stroke();
  pen.restore();
}

export function Guide({ goal, level, onSwap, swap }: { goal: string; level: Level; swap: string; onSwap: () => void }) {
  const [said, count] = goalParts(goal);
  const needle = useRef<HTMLElement>(null), far = useRef<HTMLElement>(null), map = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0, turn = 0;
    const paint = (): void => {
      frame = requestAnimationFrame(paint);
      if (needle.current && far.current) paintCompass(needle.current, far.current);
      // La carte peut être redessinée une image sur deux.
      const pen = turn++ % 2 ? null : map.current?.getContext("2d");
      if (pen) paintMap(pen, 264);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <>
      <div className="st-goal">
        <span className="st-compass" aria-hidden="true"><i ref={needle} /></span>
        <p role="status"><Karaoke text={said} file={goalFile(goal)} level={level} />{count}</p>
        <button type="button" className="st-listen" aria-label="Écouter la consigne" onClick={() => readAloud(goal)}><Icon d={EAR} /></button>
        <b ref={far} data-testid="far" />
      </div>
      <div className="st-map">
        <canvas ref={map} width={264} height={264} aria-label="Mini-carte" />
        <button type="button" onClick={onSwap}>{swap}</button>
      </div>
    </>
  );
}
