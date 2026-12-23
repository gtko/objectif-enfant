/** Le bouton de récolte : une aiguille va et vient ; appuyer dans la zone dorée donne une pièce de plus. */
import { useEffect, useRef } from "react";
import { type Gesture, resourceOf } from "./catalogue";
import { canGather, GOLDEN, type Growth, isNeat, needleAt } from "./gather";
import { tick } from "./noise";
import "./recolte.css";

const VERBS: Readonly<Record<Gesture, string>> = { cueillir: "Cueillir", couper: "Couper", creuser: "Creuser" };
interface Props { resource: string; growth: Growth; /** Niveau du héros. */ level: number; /** Un coup ; `neat` : au bon moment. */ onStrike: (neat: boolean) => void }

export function GatherRing({ resource: id, growth, level, onStrike }: Props) {
  const resource = resourceOf(id), needle = useRef<HTMLElement>(null), clock = useRef(0);
  useEffect(() => {
    let frame = 0, last = 0;
    const run = (time: number): void => {
      frame = requestAnimationFrame(run);
      clock.current += last ? (time - last) / 1000 : 0;
      last = time;
      if (needle.current) needle.current.style.left = `${(needleAt(clock.current) * 100).toFixed(1)}%`;
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, []);
  if (!resource || growth.rest > 0) return null;
  if (!canGather(resource, level)) return <p className="rf-locked">{resource.name} : reviens au niveau {resource.level}</p>;
  const hit = (): void => { tick("cueille", 0.6); onStrike(isNeat(needleAt(clock.current))); };
  return (
    <button type="button" className="rf-gather" onPointerDown={hit} onClick={(e) => { if (e.detail === 0) hit(); }} aria-label={`${VERBS[resource.gesture]} : ${resource.name}`}>
      <img src={`/rue/objets/${id}.webp`} alt="" width={72} height={72} />
      <span><strong>{VERBS[resource.gesture]}</strong>{resource.hits > 1 && <small>{Array.from({ length: resource.hits }, (_, i) => <i key={i} className={i < growth.hits ? "on" : ""} />)}</small>}</span>
      <span className="rf-gauge"><em style={{ left: `${(0.5 - GOLDEN) * 100}%`, width: `${GOLDEN * 200}%` }} /><b ref={needle} /></span>
    </button>
  );
}
