import { useEffect, useRef, useState } from "react";
import { Icon, JUMP, LookPad, press, Stick, useKeyboard } from "../ui/Pads";
import { muted, setMuted } from "../ui/scene/sound";
import type { Tier } from "../ui/street/gauge";
import { goalText } from "../ui/street/guide";
import { Guide } from "../ui/street/GuideHud";
import { drink, type Near, resetStreet, speakTo, store, type StreetHud, streetNow, tell, useStreet, wish } from "../ui/street/link";
import { NAMES } from "../ui/street/missions";
import { readSave } from "../ui/street/save";
import { Shop } from "../ui/street/ShopPanel";
import { heartsOf } from "../ui/street/shop";
import { Speech } from "../ui/street/Speech";
import { hush, music } from "../ui/street/voice";
import { Welcome } from "../ui/street/Welcome";
import "./world.css";
import "./street.css";

const QUALITY: Readonly<Record<Tier, string>> = { high: "belle", medium: "moyenne", low: "légère" };
const TALK = "M4 4h16v11H11l-5 5v-5H4z", GATE = "M5 21V10a7 7 0 0 1 14 0v11h-4V10a3 3 0 0 0-6 0v11z", SWORD = "M21 3l-1.5 5-7.5 7.5 1.5 1.5-1.5 1.5-2.2-2.2L5.5 20 4 18.5l3.7-3.8L5.5 12.5 7 11l1.5 1.5 8-8z", FLASK = "M9 3h6v2h-1v4l5 9a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3l5-9V5H9z";

/** Réglages d'essai dans l'adresse : `?qualite=high|medium|low` et `?webgpu`. WebGL 2 d'office : c'est le seul rendu vérifié pour l'instant. */
function wishes(): { tier?: Tier | undefined; webgl: boolean } {
  const query = new URLSearchParams(window.location.search), tier = query.get("qualite");
  return { webgl: !query.has("webgpu"), tier: tier === "high" || tier === "medium" || tier === "low" ? tier : undefined };
}
const Hearts = ({ now, full }: { now: number; full: number }) => <span className="st-hearts" role="img" aria-label={`${now} cœurs sur ${full}`}>{Array.from({ length: full }, (_, i) => <i key={i} className={i < now ? "on" : ""} />)}</span>;

function Sound({ place }: Pick<StreetHud, "place">) {
  const [off, setOff] = useState(muted);
  const flip = (): void => {
    setMuted(!off);
    setOff(!off);
    if (off) { music(place === "glade" ? "chasse" : "village"); return; }
    hush();
    music(null);
  };
  return <button type="button" aria-pressed={!off} onClick={flip}>{off ? "Son coupé" : "Son"}</button>;
}
function Purse({ hud: { save, place, hearts } }: { hud: StreetHud }) {
  return (
    <div className="st-purse">
      <span className="st-price" aria-label={`${save.coins} écus`}>{save.coins}</span>
      {place === "glade" && <Hearts now={hearts} full={heartsOf(save)} />}
      <Sound place={place} />
    </div>
  );
}
function act(near: Near): void { if (near === "gate") wish.travel = true; else if (near) speakTo(near); }
function Actions({ hud: { near, place, save, hearts } }: { hud: StreetHud }) {
  const label = near === "gate" ? (place === "town" ? "Vers la clairière" : "Rentrer en ville") : near && NAMES[near];
  return (
    <div className="w-actions">
      {near && <button type="button" className="st-talk" onClick={() => act(near)}><Icon d={near === "gate" ? GATE : TALK} /><span>{label}</span></button>}
      {place === "glade" && save.potions > 0 && <button type="button" className="st-drink" disabled={hearts >= heartsOf(save)} aria-label={`Boire une potion, il en reste ${save.potions}`} onClick={drink}><Icon d={FLASK} /><b>{save.potions}</b></button>}
      {place === "glade" && <button type="button" className="w-hit" aria-label="Frapper" {...press("hit")}><Icon d={SWORD} /></button>}
      <button type="button" className="w-jump" aria-label="Sauter" {...press("jump")}><Icon d={JUMP} /></button>
    </div>
  );
}
function Game({ hud }: { hud: StreetHud }) {
  const { save, place, line, shop, shout } = hud, busy = line !== null || shop, hunting = save.track === "hunt";
  return (
    <>
      <LookPad />
      <Purse hud={hud} />
      {!busy && <Guide goal={goalText(save, place)} swap={hunting ? "Livraisons" : "Chasse"} onSwap={() => store({ ...save, track: hunting ? "mission" : "hunt" })} />}
      {hud.foe !== null && !busy && <progress className="st-foe" max={1} value={hud.foe} aria-label="Vie du sanglier" />}
      {shout && <p className="st-shout" role="status">{shout}</p>}
      <p className="st-gauge">{hud.fps ? `${Math.round(hud.fps)} images/s · au pire ${Math.round(hud.worst)}` : "Mesure en cours"} · {hud.api} · qualité {QUALITY[hud.tier]}</p>
      {line && <Speech line={line} />}
      {shop && <Shop save={save} />}
      {!busy && <Stick />}
      {!busy && <Actions hud={hud} />}
    </>
  );
}

/** La ville médiévale : livraisons à énigmes, boutique et chasse. */
export function Street() {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useStreet();
  useKeyboard();
  useEffect(() => {
    let stop: (() => void) | null = null, gone = false;
    tell({ save: readSave() });
    const hide = (): void => { if (document.hidden) { hush(); music(null); } else if (streetNow().playing) music(streetNow().place === "glade" ? "chasse" : "village"); };
    document.addEventListener("visibilitychange", hide);
    import("../ui/street/stage").then(async ({ startStreet }) => {
      if (gone || !canvas.current) return;
      const stage = await startStreet(canvas.current, wishes());
      if (gone) stage.stop(); else stop = stage.stop;
    }).catch(() => tell({ status: "failed" }));
    return () => { gone = true; document.removeEventListener("visibilitychange", hide); hush(); music(null); stop?.(); resetStreet(); };
  }, []);
  if (hud.status === "failed") return <main className="st-failed"><h1>La rue ne s'affiche pas</h1><p>Cet appareil ou cette connexion a du mal avec la 3D. Recharge la page pour réessayer.</p></main>;
  return (
    <main className="st-page">
      <canvas ref={canvas} aria-label="Ville médiévale en 3D" />
      {hud.playing ? <Game hud={hud} /> : <Welcome part={hud.part} ready={hud.status === "ready"} save={hud.save} />}
    </main>
  );
}
