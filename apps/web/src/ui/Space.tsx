import { useId, type CSSProperties, type ReactNode } from "react";
import type { Child } from "../data/types";
import { kidTint } from "./art";
import { Avatar } from "./components";
import "./space.css";

/** Étoiles fixes, tirées une fois pour toutes : le ciel est le même à chaque ouverture. */
function scatter(count: number, seed: number): ReadonlyArray<readonly [number, number, number]> {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => [next() * 100, next() * 100, next()] as const);
}
const STARS = scatter(110, 7);
const SPARKS = scatter(9, 42);

/** Ciel de toute l'application : nébuleuses, étoiles et deux planètes au loin. Décoratif. */
export function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      <svg className="sky-stars" width="100%" height="100%">
        {STARS.map(([x, y, v]) => <circle key={`${x}`} cx={`${x}%`} cy={`${y}%`} r={0.5 + v * 1.4} opacity={0.3 + v * 0.6} />)}
      </svg>
      {SPARKS.map(([x, y, v]) => <i key={`${x}`} className="sky-spark" style={{ left: `${x}%`, top: `${y}%`, "--size": `${10 + v * 12}px`, animationDelay: `${v * -4}s` } as CSSProperties} />)}
      <Planet className="sky-far" color="#2CB8A6" />
      <Planet className="sky-near" color="#F0569F" />
    </div>
  );
}

/** Une planète rayée, éclairée d'en haut à gauche, avec ou sans anneau. */
export function Planet({ color, ring = false, className = "" }: { color: string; ring?: boolean; className?: string }) {
  const id = useId();
  const r = ring ? 58 : 92;
  const mix = (other: string, part: number) => ({ stopColor: `color-mix(in srgb, ${color}, ${other} ${part}%)` });
  return (
    <svg className={`planet ${className}`} viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}g`} cx=".33" cy=".28" r=".85">
          <stop style={mix("white", 62)} />
          <stop offset=".52" style={mix("white", 4)} />
          <stop offset="1" style={mix("#1A0A55", 68)} />
        </radialGradient>
        <clipPath id={`${id}c`}><circle r={r} /></clipPath>
      </defs>
      <circle r={r + 8} fill={color} opacity=".2" />
      {ring && <path className="planet-ring back" d="M-94 22A97 24 -14 0 1 92 -26" />}
      <circle r={r} fill={`url(#${id}g)`} />
      <g clipPath={`url(#${id}c)`} className="planet-bands">
        <path d="M-100 -34q50 20 100 0t100 0v22q-50 20-100 0t-100 0ZM-100 26q50-18 100 0t100 0v30q-50 18-100 0t-100 0Z" />
      </g>
      {ring && <path className="planet-ring" d="M-94 22A97 24 -14 0 0 92 -26" />}
    </svg>
  );
}

/** Part du tour déjà parcourue, de 0 à 100. */
export const orbitShare = (value: number, max: number): number => (max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0);

type Rider = Pick<Child, "emoji" | "color" | "avatarUrl" | "name">;

/** L'enfant sur sa planète, et l'orbite de ses points qui se referme quand le compte est plein. */
export function KidPlanet({ child, score, size, children }: { child: Rider; score: { value: number; max: number } | null; size: number; children?: ReactNode }) {
  const id = useId();
  const share = score ? orbitShare(score.value, score.max) : 0;
  const label = score ? `${score.value} sur ${score.max}` : child.name;
  return (
    <div className="orbit" role="img" aria-label={label} style={{ ...kidTint(child.color), "--size": `${size}px` } as CSSProperties}>
      <Planet color={child.color} />
      {score && (
        <svg className="orbit-track" viewBox="0 0 100 100" aria-hidden="true">
          <defs><linearGradient id={id}><stop stopColor="#FF7AC6" /><stop offset="1" stopColor="#FFC94D" /></linearGradient></defs>
          <circle cx="50" cy="50" r="46.5" />
          {share > 0 && <circle className="orbit-done" cx="50" cy="50" r="46.5" pathLength="100" stroke={`url(#${id})`} strokeDasharray={`${share} 100`} />}
        </svg>
      )}
      <Avatar child={child} size={Math.round(size * 0.5)} />
      {children}
    </div>
  );
}
