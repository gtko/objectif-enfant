import { useEffect, useState } from "react";
import type { Hero } from "../data/types";
import { celebrate } from "../ui/components";
import { heroSheet } from "../ui/hero";
import { Icon, JUMP, LookPad, press, Stick, useKeyboard } from "../ui/Pads";
import { type Door, onCue, setAvatar, useHud } from "../ui/scene/game";
import { muted, playCue, setMuted } from "../ui/scene/sound";
import "./world.css";

const DOOR_WORDS: Readonly<Record<Door, string>> = { home: "Entrer au château", shop: "Voir le marchand", history: "Lire mon histoire", hero: "Aller au camp" };
const SWORD = "M20 3l-1 5-8.5 8.5 1.5 1.5-1.5 1.5-2.2-2.2L5 20.6 3.4 19l3.3-3.3-2.2-2.2L6 12l1.5 1.5L16 5z";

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
        <p>Cet appareil a du mal avec le monde en 3D. Tes missions et la boutique marchent quand même.</p>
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
