/** La grande carte du royaume : où je suis, où est le but, et le voyage vers les villes déjà découvertes. */
import { useState } from "react";
import { orders, radar, tell } from "./link";
import type { Save } from "./quest";
import { BIOME_NAMES, type TownId, townOf, TOWNS } from "./region/atlas";
import type { Spot } from "./ground";

/** Coin nord-ouest et côté de l'image, en mètres. */
const WEST = -540, NORTH = -570, SIDE = 1200;
export const pinAt = ({ x, z }: Spot): { left: string; top: string } => { const share = (v: number): string => `${(Math.min(0.99, Math.max(0.01, v / SIDE)) * 100).toFixed(1)}%`; return { left: share(x - WEST), top: share(z - NORTH) }; };

export function MapPanel({ save }: { save: Save }) {
  const [picked, setPicked] = useState<TownId | null>(null), town = picked && townOf(picked), known = (id: string): boolean => save.seen.includes(id);
  return (
    <div className="st-shop st-atlas" role="dialog" aria-label="Carte du royaume">
      <header>
        <h2>Le royaume</h2>
        <span>{save.seen.length} villes sur {TOWNS.length}</span>
        <button type="button" className="btn" onClick={() => tell({ panel: null })}>Fermer</button>
      </header>
      <div className="st-chart">
        <img src="/rue/carte.webp" alt="" />
        {TOWNS.map(({ id, name, at }) => <button key={id} type="button" className={known(id) ? "known" : ""} aria-pressed={picked === id} aria-label={known(id) ? name : "Ville inconnue"} style={pinAt(at)} onClick={() => setPicked(id)}>{known(id) ? name : "?"}</button>)}
        {radar.target && <i className="goal" style={pinAt(radar.target.at)} title="Ton but" />}
        <i className="me" style={pinAt(radar.hero)} title="Tu es ici" />
      </div>
      <footer>
        <p>{town ? `${known(town.id) ? town.name : "Ville à découvrir"}, ${BIOME_NAMES[town.biome]}. Niveau conseillé : ${town.level}.` : "Touche une ville. Le point bleu, c'est toi ; l'étoile, c'est ton but."}</p>
        {town && known(town.id) && <button type="button" className="btn gold" onClick={() => { orders.travel = town.id; }}>Y aller</button>}
      </footer>
    </div>
  );
}
