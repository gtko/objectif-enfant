import { useEffect, useRef, useState } from "react";
import { monsterAt, type HeroKind } from "@objectif-enfant/core";
import { loadStage } from "../ui/hero3d/load";
import type { HeroStage } from "../ui/hero3d/stage";

interface HeroSceneProps {
  kind: HeroKind;
  stage: number;
  world: number;
  sleeping?: boolean;
  /** Rang du monstre affronté, ou null au camp. */
  rank?: number | null;
  /** Donne la scène à l'écran pour lancer les mouvements ; null quand elle se ferme. */
  onReady?: (scene: HeroStage | null) => void;
  onTap?: () => void;
  label: string;
}

/** La fenêtre 3D : charge la scène, la suit à la taille de l'écran et l'éteint en partant. Sans 3D, l'écran reste jouable. */
export function HeroScene({ kind, stage, world, sleeping = false, rank = null, onReady, onTap, label }: HeroSceneProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<HeroStage | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let live: HeroStage | null = null;
    let gone = false;
    const fit = () => live?.resize(el.clientWidth, el.clientHeight);
    const watcher = new ResizeObserver(fit);
    loadStage(el).then((s) => {
      if (gone) { s.dispose(); return; }
      live = s;
      fit();
      s.run();
      setScene(s);
    }).catch(() => setBroken(true));
    watcher.observe(el);
    return () => {
      gone = true;
      watcher.disconnect();
      live?.dispose();
    };
  }, []);

  useEffect(() => { scene?.setWorld(world); }, [scene, world]);
  useEffect(() => { scene?.setHero(kind, stage); }, [scene, kind, stage]);
  useEffect(() => { scene?.setSleeping(sleeping); }, [scene, sleeping]);
  useEffect(() => { scene?.setMonster(rank === null ? null : monsterAt(rank)); }, [scene, rank]);
  useEffect(() => {
    onReady?.(scene);
    return () => onReady?.(null);
  }, [scene, onReady]);

  return (
    <div className="h-scene" onPointerDown={onTap}>
      <canvas ref={canvas} role="img" aria-label={label} />
      {!scene && !broken && <p className="h-veil" role="status">Le feu de camp s'allume…</p>}
      {broken && <p className="h-veil">Cet appareil ne peut pas afficher la 3D, mais ton héros est bien là !</p>}
    </div>
  );
}
