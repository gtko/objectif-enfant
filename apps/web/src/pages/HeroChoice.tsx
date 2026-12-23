import { useState, type FormEvent } from "react";
import { HERO_KINDS, heroStage, levelFor, type HeroKind } from "@objectif-enfant/core";
import type { Hero } from "../data/types";
import { HERO_WORDS } from "../ui/hero";
import { HeroScene } from "./HeroScene";

interface HeroChoiceProps { hero: Hero | null; xp: number; onChoose: (kind: HeroKind, name: string) => Promise<void>; onCancel?: () => void }

/** Choisir son personnage et son nom, avec l'aperçu en 3D. Changer plus tard garde tout ce qui est gagné. */
export function HeroChoice({ hero, xp, onChoose, onCancel }: HeroChoiceProps) {
  const [kind, setKind] = useState<HeroKind>(hero?.kind ?? "ninja");
  const [name, setName] = useState(hero?.name ?? "");
  const words = HERO_WORDS[kind];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) void onChoose(kind, name.trim());
  };
  return (
    <form className="h-choice" onSubmit={submit}>
      <div className="h-window">
        <HeroScene kind={kind} stage={heroStage(levelFor(xp).level)} world={0} label={`Aperçu : ${words.name}`} />
      </div>
      <div className="h-panel">
        <h2>{hero ? "Changer de héros" : "Choisis ton héros"}</h2>
        <p className="muted">{hero ? "Tu gardes ton niveau, tes techniques et tes victoires." : "Ton héros grandira avec toi : chaque point que tu gagnes le rend plus fort."}</p>
        <div className="h-kinds" role="radiogroup" aria-label="Personnage">
          {HERO_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={k === kind} className={`h-kind${k === kind ? " on" : ""}`} onClick={() => setKind(k)}>
              <b>{HERO_WORDS[k].name}</b><span>{HERO_WORDS[k].pitch}</span>
            </button>
          ))}
        </div>
        <label className="field">Son nom
          <input className="input" value={name} maxLength={20} placeholder="Kaze, Arthur, Lila…" onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" className="btn gold block" disabled={!name.trim()}>{hero ? "Je valide" : "Commencer l'aventure"}</button>
        {onCancel && <button type="button" className="btn ghost block" onClick={onCancel}>Annuler</button>}
      </div>
    </form>
  );
}
