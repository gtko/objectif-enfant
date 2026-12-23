/** « Crée ton héros » : de grosses images à toucher, le personnage en 3D qui change tout de suite, et chaque choix dit à voix haute. */
import { useState } from "react";
import { readAloud } from "../reading/aloud";
import { anyLook, BODIES, type Body, CLOTHS, EYES, FIRST_LOOK, HAIR_NAMES, HAIRS, type Look, OUTFIT_NAMES, OUTFITS, SKINS, type Shade, type Swatch, TONES } from "./look";
import type { Frame } from "./stand";
import { useStand } from "./useStand";

const BODY_NAMES: Readonly<Record<Body, string>> = { girl: "Fille", boy: "Garçon" };
/** Les étapes, dans l'ordre où un enfant y pense. */
const STEPS = ["Corps", "Cheveux", "Yeux", "Tenue"] as const;
type Step = (typeof STEPS)[number];
const FRAME_OF: Readonly<Record<Step, Frame>> = { Corps: "body", Cheveux: "face", Yeux: "face", Tenue: "body" };

function Swatches({ part, list, look, onPick }: { part: Shade; list: readonly Swatch[]; look: Look; onPick(next: Look, said: string): void }) {
  return (
    <div className="kd-swatches" role="radiogroup" aria-label="Couleur">
      {list.map(({ name, color }, rank) => <button key={name} type="button" role="radio" aria-checked={look[part] === rank} aria-label={name} style={{ background: `#${color.toString(16).padStart(6, "0")}` }} onClick={() => onPick({ ...look, [part]: rank }, name)} />)}
    </div>
  );
}
function Words<T extends string>({ list, names, chosen, onPick }: { list: readonly T[]; names: Readonly<Record<T, string>>; chosen: T; onPick(id: T): void }) {
  return <div className="kd-words" role="radiogroup" aria-label="Choix">{list.map((id) => <button key={id} type="button" role="radio" aria-checked={chosen === id} onClick={() => onPick(id)}>{names[id]}</button>)}</div>;
}
function Choices({ step, look, onPick }: { step: Step; look: Look; onPick(next: Look, said: string): void }) {
  const shades = (part: Shade, list: readonly Swatch[]) => <Swatches part={part} list={list} look={look} onPick={onPick} />;
  if (step === "Corps") return <><Words list={BODIES} names={BODY_NAMES} chosen={look.body} onPick={(body) => onPick({ ...look, body }, BODY_NAMES[body])} />{shades("skin", SKINS)}</>;
  if (step === "Cheveux") return <><Words list={HAIRS} names={HAIR_NAMES} chosen={look.hair} onPick={(hair) => onPick({ ...look, hair }, HAIR_NAMES[hair])} />{shades("tone", TONES)}</>;
  if (step === "Yeux") return shades("eyes", EYES);
  return <><Words list={OUTFITS} names={OUTFIT_NAMES} chosen={look.outfit} onPick={(outfit) => onPick({ ...look, outfit }, OUTFIT_NAMES[outfit])} />{shades("cloth", CLOTHS)}</>;
}

/** `part` : avancement du chargement de la ville, qui arrive pendant ce temps. */
export function Maker({ start, part, onDone }: { start: Look | null; part: number; onDone(look: Look): void }) {
  const [look, setLook] = useState<Look>(() => start ?? { ...FIRST_LOOK, body: "girl", hair: "longue" }), [step, setStep] = useState<Step>("Corps"), { canvas, stand, shown, failed, spin } = useStand(look), rank = STEPS.indexOf(step), next = STEPS[rank + 1];
  const go = (to: Step): void => { setStep(to); stand?.frame(FRAME_OF[to]); readAloud(to); };
  const pick = (chosen: Look, said: string): void => { setLook(chosen); readAloud(said); if (chosen.outfit !== look.outfit || chosen.body !== look.body) stand?.once("Interact", 1.6); };
  return (
    <div className="kd-maker" role="dialog" aria-label="Crée ton héros">
      <h1>Crée ton héros</h1>
      <div className="kd-view" {...spin}>
        <canvas ref={canvas} aria-label="Ton héros en 3D" className={shown ? "on" : ""} />
        {!shown && !failed && <p role="status">Ton héros arrive…</p>}
        {failed && <p>Ton héros t'attend dans la ville.</p>}
        <button type="button" className="kd-dice" onClick={() => { setLook(anyLook()); stand?.once("Interact", 1.6); }}>Au hasard</button>
      </div>
      <div className="kd-panel">
        <div className="kd-steps" role="tablist" aria-label="Étapes">{STEPS.map((one) => <button key={one} type="button" role="tab" aria-selected={one === step} onClick={() => go(one)}>{one}</button>)}</div>
        <div className="kd-choices" role="tabpanel" aria-label={step}><Choices step={step} look={look} onPick={pick} /></div>
        {next ? <button type="button" className="btn gold kd-next" onClick={() => go(next)}>Suivant</button> : <button type="button" className="btn gold kd-next" onClick={() => onDone(look)}>C'est moi !</button>}
        <progress max={1} value={part} aria-label="La ville se prépare" />
      </div>
    </div>
  );
}
