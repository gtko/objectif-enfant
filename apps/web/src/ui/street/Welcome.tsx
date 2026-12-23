/** Écran d'accueil : la ville au soleil couchant, l'épée qui se remplit, le choix de la classe, puis « Jouer ». */
import { useEffect, useState } from "react";
import { LEVEL_NAMES, LEVELS } from "./missions";
import { CampPanel } from "./CampPanel";
import { emptyChest, store, tell } from "./link";
import { Maker } from "./kid/Maker";
import type { Save } from "./quest";
import { readSave } from "./save";
import { findsAt } from "./tale/camp";
import { music } from "./voice";

const TIPS = [
  "Suis la flèche dorée : elle flotte au-dessus de ton but.",
  "Une bonne réponse du premier coup rapporte plus d'écus.",
  "Quand une gelée bondit, saute !",
  "Le sanglier gratte le sol avant de charger. Écarte-toi !",
  "Récolte quand l'aiguille est dans la zone dorée : tu gagnes une pièce de plus.",
  "Ouvre la carte pour voyager vers une ville déjà découverte.",
  "Une bête étourdie prend deux fois plus de dégâts.",
  "Mélusine vend des chapeaux, des armes et un petit compagnon.",
  "Glisse ton doigt sur le paysage pour regarder autour de toi.",
];
const TITLE = "Le royaume des cinq Flammes";

function Sword({ part }: { part: number }) {
  const percent = Math.round(part * 100);
  return (
    <div className="st-sword">
      <progress className="sr-only" max={100} value={percent} aria-label="Chargement" />
      <svg viewBox="0 0 520 76" aria-hidden="true">
        <defs>
          <linearGradient id="st-steel" x2="0" y2="1"><stop offset="0" stopColor="#fff6d8" /><stop offset=".48" stopColor="#ffc93c" /><stop offset=".52" stopColor="#e2912a" /><stop offset="1" stopColor="#ffdf8a" /></linearGradient>
          <clipPath id="st-blade"><path d="M112 22H452L512 38L452 54H112Z" /></clipPath>
        </defs>
        <path d="M112 22H452L512 38L452 54H112Z" fill="#2a1d33" stroke="#f7e6c4" strokeWidth="3" />
        <g clipPath="url(#st-blade)"><rect className="st-fill" x="112" y="20" width="400" height="36" fill="url(#st-steel)" style={{ transform: `scaleX(${part})` }} /><path d="M112 38H500" stroke="#7a4a12" strokeOpacity=".35" strokeWidth="2" /></g>
        <path d="M100 4q14 4 14 14v40q0 10-14 14q-10-6-10-16V20q0-10 10-16Z" fill="#d9952a" stroke="#5c3510" strokeWidth="3" />
        <rect x="30" y="28" width="62" height="20" rx="6" fill="#7a3d22" stroke="#3b2010" strokeWidth="3" />
        <path d="M44 28v20M58 28v20M72 28v20" stroke="#c98a52" strokeWidth="3" />
        <circle cx="20" cy="38" r="13" fill="#c8323c" stroke="#d9952a" strokeWidth="5" />
      </svg>
    </div>
  );
}

export function Welcome({ part, ready, save }: { part: number; ready: boolean; save: Save }) {
  const [tip, setTip] = useState(0), [camp, setCamp] = useState(false), [making, setMaking] = useState(() => readSave().look === null), begun = save.stage > 0 || save.tale > 0 || save.mission > 0 || save.coins > 0, finds = findsAt(save.camp, Date.now());
  useEffect(() => {
    const timer = setInterval(() => setTip((n) => n + 1), 4200);
    return () => clearInterval(timer);
  }, []);
  /** Ce que le héros a rapporté pendant l'absence va dans le sac, même si l'on n'est pas passé par le camp. */
  const enter = (): void => { music("village"); emptyChest(); tell({ playing: true, ...(finds > 0 ? { shout: `Ton héros a rapporté ${finds} trouvaille${finds > 1 ? "s" : ""} !` } : {}) }); };
  if (making) return <Maker start={save.look} part={ready ? 1 : part} onDone={(look) => { store({ ...save, look }); setMaking(false); }} />;
  return (
    <div className="st-welcome">
      <img src="/rue/accueil.webp" alt="" />
      <div className="st-sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 1.7) % 9}s`, animationDuration: `${8 + (i % 5) * 2}s` }} />)}</div>
      <h1>{TITLE}</h1>
      <div className="st-gate">
        <div className="st-levels" role="radiogroup" aria-label="Classe">
          {LEVELS.map((level) => <button key={level} type="button" role="radio" aria-checked={save.level === level} onClick={() => store({ ...save, level })}>{LEVEL_NAMES[level]}</button>)}
        </div>
        {ready ? <button type="button" className="btn gold st-play" onClick={enter}>{begun ? "Continuer" : "Jouer"}</button> : <Sword part={part} />}
        {begun && <button type="button" className="btn st-tent" onClick={() => setCamp(true)}>{finds > 0 ? `Le camp : ${finds} trouvaille${finds > 1 ? "s" : ""}` : "Le camp"}</button>}
        <button type="button" className="btn st-tent" onClick={() => setMaking(true)}>Mon héros</button>
        <p key={tip} className="st-tip">{TIPS[tip % TIPS.length]}</p>
      </div>
      {camp && <CampPanel save={save} onClose={() => setCamp(false)} />}
    </div>
  );
}
