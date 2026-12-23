/** Le camp à l'écran : le héros travaille pendant l'absence de l'enfant, qui peut l'aider en tapotant. S'ouvre sans attendre la 3D. */
import { useEffect, useState } from "react";
import { emptyChest, helpHero, sendHero } from "./link";
import type { Save } from "./quest";
import { CHEST, findsAt, JOBS, type Job, PEP, pepAt, type Prize, TAPS } from "./tale/camp";

const NAMES: Readonly<Record<Job, readonly [name: string, verb: string]>> = { recolte: ["Récolter", "cueille"], peche: ["Pêcher", "pêche"], chasse: ["Chasser", "chasse"] };

function Prizes({ found: { prizes, coins } }: { found: { prizes: readonly Prize[]; coins: number } }) {
  return (
    <ul className="st-prizes" aria-label="Dans le coffre">
      {coins > 0 && <li><span className="st-price">{coins}</span><strong>Écus</strong></li>}
      {prizes.map(({ id, name, count, image }) => <li key={id}>{image && <img src={`/rue/objets/${id}.webp`} alt="" width={72} height={72} />}<strong>{name}</strong><small>× {count}</small></li>)}
      {!coins && !prizes.length && <li><strong>Ton sac est plein ! Vends des poissons à Mélusine.</strong></li>}
    </ul>
  );
}
export function CampPanel({ save, onClose }: { save: Save; onClose: () => void }) {
  const [now, setNow] = useState(Date.now), [found, setFound] = useState<{ prizes: Prize[]; coins: number } | null>(null), { camp } = save, finds = findsAt(camp, now), pep = pepAt(camp, now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(timer); }, []);
  return (
    <div className="st-shop st-camp" role="dialog" aria-label="Le camp">
      <header><h2>Le camp</h2><button type="button" className="btn" onClick={onClose}>Fermer</button></header>
      <p>Quand tu ne joues pas, ton héros travaille pour toi. Que doit-il faire ?</p>
      <div className="rf-tabs" role="radiogroup" aria-label="Travail du héros">
        {JOBS.map((job) => <button key={job} type="button" role="radio" aria-checked={camp.job === job} onClick={() => sendHero(job)}>{NAMES[job][0]}</button>)}
      </div>
      {found ? <Prizes found={found} /> : (
        <button type="button" className="st-help" disabled={pep < 1 || finds >= CHEST} onClick={() => { helpHero(); setNow(Date.now()); }}>
          <img src={`/rue/objets/${save.worn.cloth ?? "violet"}.webp`} alt="" key={camp.taps} />
          <strong>{pep < 1 ? "Ton héros se repose" : finds >= CHEST ? "Le coffre est plein !" : "Tapote pour l'aider !"}</strong>
          <progress max={TAPS} value={camp.taps % TAPS} aria-label="Prochaine trouvaille" />
        </button>
      )}
      <footer>
        <span>Énergie <progress max={PEP} value={pep} aria-label="Énergie du héros" /></span>
        {found ? <button type="button" className="btn gold" onClick={() => setFound(null)}>Au travail !</button>
          : <button type="button" className="btn gold" disabled={finds < 1} onClick={() => { setFound(emptyChest()); setNow(Date.now()); }}>{finds ? `Ouvrir le coffre (${finds})` : `Il ${NAMES[camp.job][1]}…`}</button>}
      </footer>
    </div>
  );
}
