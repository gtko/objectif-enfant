import { useRef, useState } from "react";
import { fightHp, heroStrength, monsterAt, SKILL_CHARGE, skillDamage } from "@objectif-enfant/core";
import type { Hero } from "../data/types";
import { Bar, buzz } from "../ui/components";
import { heroSheet, monsterName } from "../ui/hero";
import type { HeroStage } from "../ui/hero3d/stage";
import { HeroScene } from "./HeroScene";

interface HeroFightProps { hero: Hero; xp: number; onWin: (rank: number) => Promise<void>; onLeave: () => void }
interface Hit { id: number; damage: number; big: boolean }

/** Laisse le temps de voir le monstre tomber avant de compter la victoire. */
const FALL_MS = 1100;

/** Le combat : chaque appui donne un coup, cinq coups rechargent la technique. On ne peut pas perdre, seulement partir. */
export function HeroFight({ hero, xp, onWin, onLeave }: HeroFightProps) {
  const [monster] = useState(() => monsterAt(hero.victories));
  const [full] = useState(() => fightHp(monster, xp));
  const sheet = heroSheet(hero.kind, xp);
  const [hp, setHp] = useState(full);
  const [charge, setCharge] = useState(0);
  const [hits, setHits] = useState<Hit[]>([]);
  const left = useRef(full);
  const count = useRef(0);
  const scene = useRef<HeroStage | null>(null);
  const [ready] = useState(() => (s: HeroStage | null) => { scene.current = s; });
  const won = hp === 0;

  const strike = (special: boolean) => {
    if (left.current === 0 || (special && charge < SKILL_CHARGE)) return;
    const damage = special ? skillDamage(xp) : heroStrength(xp);
    left.current = Math.max(0, left.current - damage);
    count.current += 1;
    setHp(left.current);
    setCharge((c) => (special ? 0 : Math.min(SKILL_CHARGE, c + 1)));
    setHits((list) => [...list.slice(-4), { id: count.current, damage, big: special }]);
    scene.current?.play(special ? "special" : "attack");
    buzz(special ? 60 : 15);
    if (left.current > 0) return;
    scene.current?.defeat();
    setTimeout(() => void onWin(monster.rank), FALL_MS);
  };

  return (
    <section className="h-fight" aria-label={`Combat contre ${monsterName(monster)}`}>
      <div className="h-window">
        <HeroScene kind={hero.kind} stage={sheet.stage} world={monster.world} rank={monster.rank} onReady={ready} onTap={() => strike(false)} label={`${hero.name} affronte ${monsterName(monster)}`} />
        <div className={`h-foe${monster.boss ? " boss" : ""}`}>
          <h2>{monsterName(monster)}</h2>
          <div role="meter" aria-label="Vie du monstre" aria-valuemin={0} aria-valuemax={full} aria-valuenow={hp}><Bar value={hp} max={full} /></div>
        </div>
        {hits.map((h) => <span key={h.id} className={`h-hit${h.big ? " big" : ""}`} style={{ left: `${58 + ((h.id * 7) % 20)}%` }} aria-hidden="true">−{h.damage}</span>)}
        {won && <p className="h-victory" role="status">Victoire !</p>}
      </div>
      <div className="h-moves">
        <button type="button" className="btn coral h-big" disabled={won} onClick={() => strike(false)}>Attaquer !</button>
        <button type="button" className="btn gold h-big" disabled={won || charge < SKILL_CHARGE} onClick={() => strike(true)}>
          {sheet.best}
          <span className="h-pips" role="img" aria-label={`Recharge ${charge} sur ${SKILL_CHARGE}`}>
            {Array.from({ length: SKILL_CHARGE }, (_, i) => <i key={i} className={i < charge ? "on" : ""} />)}
          </span>
        </button>
        <button type="button" className="btn ghost" disabled={won} onClick={onLeave}>Revenir au camp</button>
      </div>
    </section>
  );
}
