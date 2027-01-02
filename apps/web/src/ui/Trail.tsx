import type { CSSProperties, ReactNode } from "react";
import type { Child } from "../data/types";
import { kidTint, resolveArt } from "./art";
import { Avatar } from "./components";
import "./trail.css";

type Point = readonly [number, number];
type Spot = { x: number; y: number; s: number };

const at = ({ x, y, s }: Spot) => `translate(${x} ${y}) scale(${s})`;

function Tree({ light = false, ...spot }: Spot & { light?: boolean }) {
  return (
    <g transform={at(spot)}>
      <ellipse cy="3" rx="30" ry="7" className="t-shade" />
      <rect x="-6" y="-34" width="12" height="38" rx="5" fill="#8A5230" />
      <g fill={light ? "#2FA35A" : "#22834A"}><circle cx="-17" cy="-46" r="23" /><circle cx="17" cy="-48" r="24" /></g>
      <circle cy="-66" r="29" fill={light ? "#46B86B" : "#2FA35A"} />
      <circle cx="-9" cy="-75" r="9" fill="#fff" opacity=".2" />
    </g>
  );
}

function Pine(spot: Spot) {
  return (
    <g transform={at(spot)}>
      <ellipse cy="3" rx="26" ry="6" className="t-shade" />
      <rect x="-5" y="-14" width="10" height="18" fill="#7A4628" />
      <path d="M0-104 26-58h-52ZM0-80l33 46h-66ZM0-56 40-8h-80Z" fill="#1F8A6B" stroke="#1F8A6B" strokeWidth="8" strokeLinejoin="round" />
      <path d="M0-104V-8h40L22-34h11L18-58h8Z" className="t-shade" />
    </g>
  );
}

function Flower({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0v14" stroke="#1D7A43" strokeWidth="3" />
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} r="4.6" cx="6" fill={color} transform={`rotate(${a})`} />)}
      <circle r="4" fill="#FFD23F" />
    </g>
  );
}

const Cloud = ({ className }: { className: string }) => (
  <svg className={`t-cloud ${className}`} viewBox="-32 -56 146 88"><circle r="30" /><circle cx="36" cy="-16" r="38" /><circle cx="80" r="30" /><rect x="-28" width="138" height="30" rx="15" /></svg>
);

/** Paysage de toute l'application : ciel, soleil, nuages et collines en haut de page. Décoratif. */
export function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <i className="t-sun" />
      <Cloud className="a" /><Cloud className="b" /><Cloud className="c" />
      <svg className="t-hills" viewBox="0 0 1200 400" preserveAspectRatio="none">
        <path fill="#A5E3C4" d="M0 90Q160 0 330 70T640 50T920 40T1200 80V400H0Z" />
        <path fill="#7FD3A8" d="M0 160Q220 80 430 130T840 90T1200 130V400H0Z" />
        <path fill="#57C287" d="M0 230Q190 160 420 200T860 170T1200 220V400H0Z" />
        <path fill="var(--bg)" d="M0 372Q300 330 620 366T1200 350V401H0Z" />
      </svg>
      <svg className="t-wood left" viewBox="0 0 200 150"><Pine x={36} y={128} s={0.9} /><Pine x={86} y={138} s={1.15} /><Tree x={150} y={142} s={0.9} /></svg>
      <svg className="t-wood right" viewBox="0 0 200 150"><Tree x={44} y={134} s={0.9} light /><Pine x={100} y={130} s={1.1} /><Tree x={156} y={142} s={1} /></svg>
    </div>
  );
}

/** Le sentier : des courbes de Bézier mises bout à bout, du bas de l'image jusqu'à la récompense. */
const START: Point = [84, 606];
const CURVES: ReadonlyArray<readonly [Point, Point, Point]> = [
  [[250, 600], [520, 610], [520, 500]],
  [[520, 392], [124, 470], [124, 356]],
  [[124, 236], [452, 340], [500, 226]],
  [[530, 154], [408, 158], [508, 98]],
];
const PATH = `M${START.join(" ")}${CURVES.map((c) => `C${c.flat().join(" ")}`).join("")}`;

/** Points du sentier avec la distance déjà parcourue. */
const WALK = CURVES.flatMap(([a, b, end], n) => {
  const from = n === 0 ? START : (CURVES[n - 1] as (typeof CURVES)[number])[2];
  return Array.from({ length: 30 }, (_, i) => {
    const t = (i + 1) / 30, u = 1 - t;
    const mix = (k: 0 | 1) => u ** 3 * from[k] + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t ** 3 * end[k];
    return [mix(0), mix(1)] as const;
  });
}).reduce<Array<{ x: number; y: number; done: number }>>((all, [x, y]) => {
  const last = all[all.length - 1] as { x: number; y: number; done: number };
  return [...all, { x, y, done: last.done + Math.hypot(x - last.x, y - last.y) }];
}, [{ x: START[0], y: START[1], done: 0 }]);
const LENGTH = (WALK[WALK.length - 1] as (typeof WALK)[number]).done;

/** Endroit du sentier à une part donnée du chemin, de 0 (départ) à 100 (récompense). */
export function trailSpot(share: number): Point {
  const spot = WALK.find((p) => p.done >= (share / 100) * LENGTH) ?? { x: 508, y: 98 };
  return [spot.x, spot.y];
}

/** Part du chemin déjà parcourue, de 0 à 100. */
export const pathShare = (value: number, max: number): number => (max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0);

const STAR = "M0-13 4-5l9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z";

function Stone({ share, reached }: { share: number; reached: boolean }) {
  const [x, y] = trailSpot(share);
  return (
    <g transform={`translate(${x} ${y})`} className={`t-stone${reached ? " on" : ""}`}>
      <ellipse cy="8" rx="28" ry="20" className="edge" />
      <ellipse rx="28" ry="20" className="top" />
      {reached && <path d={STAR} />}
    </g>
  );
}

/** Une image de l'appli posée dans le dessin : photo, illustration ou emoji, les pieds en (x, y). */
function Pic({ value, url, x, y, size }: { value: string; url: string | null; x: number; y: number; size: number }) {
  const art = resolveArt(value);
  const box = { x: x - size / 2, y: y - size, width: size, height: size };
  if (url) return <image href={url} {...box} preserveAspectRatio="xMidYMid slice" className="t-photo" />;
  if ("src" in art) return <image href={art.src} {...box} />;
  return <text x={x} y={y - size * 0.12} fontSize={size * 0.8} textAnchor="middle">{art.emoji}</text>;
}

type Rider = Pick<Child, "emoji" | "color" | "avatarUrl" | "name">;
export interface TrailEnd { emoji: string; url: string | null }

/** Le parcours de l'enfant jusqu'à sa récompense : dix étapes, et lui sur la dernière atteinte. Décoratif. */
export function Trail({ child, photo, share, end }: { child: Rider; photo: string | null; share: number; end: TrailEnd }) {
  // au bout du chemin, l'enfant s'arrête juste devant sa récompense
  const here = Math.min(share, 88);
  const [x, y] = trailSpot(here);
  const stones = [10, 20, 30, 40, 50, 60, 70, 80, 90].filter((s) => Math.abs(s - here) > 6);
  return (
    <svg className="t-trail" viewBox="0 0 640 660" aria-hidden="true">
      <Pine x={64} y={300} s={0.9} /><Pine x={300} y={258} s={0.75} /><Tree x={596} y={250} s={0.8} />
      <ellipse cx="516" cy="112" rx="104" ry="32" fill="#2B9153" /><ellipse cx="516" cy="102" rx="104" ry="32" fill="#7BDB8E" />
      <path d={PATH} className="t-path edge" transform="translate(0 10)" /><path d={PATH} className="t-path" /><path d={PATH} className="t-path dots" />
      <Tree x={322} y={398} s={0.95} light /><Tree x={594} y={420} s={1.1} /><Tree x={52} y={500} s={1} /><Tree x={352} y={560} s={0.75} light /><Pine x={596} y={606} s={0.95} />
      <Flower x={214} y={352} color="#fff" /><Flower x={420} y={384} color="#FF7AA8" /><Flower x={236} y={512} color="#FF7AA8" /><Flower x={432} y={628} color="#fff" /><Flower x={604} y={490} color="#FFB03F" />
      {stones.map((s) => <Stone key={s} share={s} reached={s <= share} />)}
      <Pic value={end.emoji} url={end.url} x={520} y={106} size={104} />
      <g className="t-kid" style={{ transform: `translate(${x}px, ${y}px)` }}>
        <ellipse cy="12" rx="46" ry="31" className="edge" /><ellipse rx="46" ry="31" className="top" />
        <Pic value={child.emoji} url={photo} x={0} y={10} size={118} />
      </g>
    </svg>
  );
}

/** Nombre de galets : un par point jusqu'à douze, sinon dix pour tout le compte. */
export const pipCount = (max: number): number => (max > 0 && max <= 12 ? max : 10);

/** Les points de la période en galets dorés. */
export function Pips({ value, max }: { value: number; max: number }) {
  const count = pipCount(max);
  const on = Math.round((pathShare(value, max) / 100) * count);
  return <span className="t-pips" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} className={i < on ? "on" : ""} />)}</span>;
}

/** L'enfant sur sa colline, à sa couleur, avec les points de la période à ses pieds. */
export function KidHill({ child, score, children }: { child: Rider; score: { value: number; max: number } | null; children?: ReactNode }) {
  return (
    <div className="t-hill" style={kidTint(child.color) as CSSProperties}>
      <svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 122Q90 82 170 110T300 88V200H0Z" fill="#7BDB8E" /><path d="M0 158Q120 126 300 146V200H0Z" fill="#3FB26C" />
      </svg>
      <div className="t-hill-row">
        <Avatar child={child} size={112} />
        <div className="t-hill-text">{children}</div>
      </div>
      {score && <div role="img" aria-label={`${score.value} sur ${score.max}`}><Pips {...score} /></div>}
    </div>
  );
}
