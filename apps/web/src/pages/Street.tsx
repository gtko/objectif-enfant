import { useEffect, useRef, useState } from "react";
import { Icon, JUMP, LookPad, press, Stick, useKeyboard } from "../ui/Pads";
import { muted, setMuted } from "../ui/scene/sound";
import type { Tier } from "../ui/street/gauge";
import { goalText } from "../ui/street/guide";
import { Cinema } from "../ui/street/Cinema";
import { Guide } from "../ui/street/GuideHud";
import { drink, endFishing, isBusy, keepCamp, orders, resetStreet, speakTo, store, type StreetHud, streetNow, tell, useStreet } from "../ui/street/link";
import { ForgePanel } from "../ui/street/forge/ForgePanel";
import { BookPanel } from "../ui/street/late/BookPanel";
import { ChestPanel } from "../ui/street/late/ChestPanel";
import { StarPanel } from "../ui/street/late/StarPanel";
import { MapPanel } from "../ui/street/MapPanel";
import { NAMES } from "../ui/street/missions";
import type { Track } from "../ui/street/quest";
import { Rank } from "../ui/street/Rank";
import { BagPanel } from "../ui/street/recolte/BagPanel";
import { Fishing } from "../ui/street/recolte/FishingPanel";
import { GatherRing } from "../ui/street/recolte/GatherRing";
import { readSave } from "../ui/street/save";
import { Shop } from "../ui/street/ShopPanel";
import { heartsOf } from "../ui/street/shop";
import { SKILLS, skillOf } from "../ui/street/skills/skills";
import { Speech } from "../ui/street/Speech";
import { levelOf } from "../ui/street/tale/ranks";
import { nextTrack } from "../ui/street/tale/story";
import { ToolHint } from "../ui/street/tools/ToolHint";
import { missingFor } from "../ui/street/tools/tools";
import { hush, music } from "../ui/street/voice";
import { Welcome } from "../ui/street/Welcome";
import "./world.css";
import "./street.css";

const QUALITY: Readonly<Record<Tier, string>> = { high: "belle", medium: "moyenne", low: "légère" };
const STAR = "M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z", TALK = "M4 4h16v11H11l-5 5v-5H4z", SWORD = "M21 3l-1.5 5-7.5 7.5 1.5 1.5-1.5 1.5-2.2-2.2L5.5 20 4 18.5l3.7-3.8L5.5 12.5 7 11l1.5 1.5 8-8z", ROD = "M4 21L18 3l1.5 1.2L6 21zM19 5v9a2.5 2.5 0 1 1-2.5 2.5h1.6a1 1 0 1 0 1-1V5z", FLASK = "M9 3h6v2h-1v4l5 9a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3l5-9V5H9z";

/** Réglages d'essai dans l'adresse : `?qualite=high|medium|low` et `?webgpu`. WebGL 2 d'office : c'est le seul rendu vérifié pour l'instant. */
function wishes(): { tier?: Tier | undefined; webgl: boolean } {
  const query = new URLSearchParams(window.location.search), tier = query.get("qualite");
  return { webgl: !query.has("webgpu"), tier: tier === "high" || tier === "medium" || tier === "low" ? tier : undefined };
}
const Hearts = ({ now, full }: { now: number; full: number }) => <span className="st-hearts" role="img" aria-label={`${now} cœurs sur ${full}`}>{Array.from({ length: Math.max(now, full) }, (_, i) => <i key={i} className={i < now ? "on" : ""} />)}</span>;

function Sound({ place }: Pick<StreetHud, "place">) {
  const [off, setOff] = useState(muted);
  const flip = (): void => {
    setMuted(!off);
    setOff(!off);
    if (off) { music(place === "wild" ? "chasse" : "village"); return; }
    hush();
    music(null);
  };
  return <button type="button" aria-pressed={!off} onClick={flip}>{off ? "Son coupé" : "Son"}</button>;
}
function Purse({ hud: { save, place, hearts } }: { hud: StreetHud }) {
  return (
    <div className="st-purse">
      <span className="st-price" aria-label={`${save.coins} écus`}>{save.coins}</span>
      {place === "wild" && <Hearts now={hearts} full={heartsOf(save)} />}
      <Rank save={save} />
      <button type="button" onClick={() => tell({ panel: "bag" })}>Sac</button>
      <button type="button" onClick={() => tell({ panel: "map" })}>Carte</button>
      <button type="button" onClick={() => tell({ panel: "book" })}>Livre</button>
      <Sound place={place} />
    </div>
  );
}
function Actions({ hud: { near, place, save, hearts, beside, shore, wait } }: { hud: StreetHud }) {
  const skill = skillOf(save);
  return (
    <div className="w-actions">
      {near && <button type="button" className="st-talk" onClick={() => speakTo(near)}><Icon d={TALK} /><span>{NAMES[near]}</span></button>}
      {!near && !beside && shore && <button type="button" className="st-talk" onClick={() => tell({ fishing: shore })}><Icon d={ROD} /><span>Pêcher</span></button>}
      {place === "wild" && save.potions > 0 && <button type="button" className="st-drink" disabled={hearts >= heartsOf(save)} aria-label={`Boire une potion, il en reste ${save.potions}`} onClick={drink}><Icon d={FLASK} /><b>{save.potions}</b></button>}
      {place === "wild" && skill && <button type="button" className={`st-skill ${skill}`} disabled={wait > 0} aria-label={SKILLS[skill].name} onClick={() => { orders.skill = true; }}><Icon d={STAR} />{wait > 0 && <b>{wait}</b>}</button>}
      {place === "wild" && <button type="button" className="w-hit" aria-label="Frapper" {...press("hit")}><Icon d={SWORD} /></button>}
      <button type="button" className="w-jump" aria-label="Sauter" {...press("jump")}><Icon d={JUMP} /></button>
    </div>
  );
}
const TRACKS: Readonly<Record<Track, string>> = { tale: "Histoire", mission: "Livraisons", hunt: "Chasse", tower: "Tour", giant: "Géant" };
/** Écrans ouverts par-dessus le jeu. */
function Screens({ hud: { save, line, shop, panel, fishing } }: { hud: StreetHud }) {
  return (
    <>
      {line && <Speech line={line} level={save.level} />}
      {shop && <Shop save={save} />}
      {panel === "bag" && <BagPanel bag={save.bag} album={save.album} onClose={() => tell({ panel: null })} />}
      {panel === "chest" && <ChestPanel save={save} />}
      {panel === "forge" && <ForgePanel save={save} />}
      {panel === "book" && <BookPanel save={save} />}
      {panel === "stars" && <StarPanel save={save} />}
      {panel === "map" && <MapPanel save={save} />}
      {fishing && <Fishing grade={save.level} biome={fishing} level={levelOf(save.xp)} onEnd={endFishing} onChange={(c) => { orders.line = c; }} />}
    </>
  );
}
/** Près d'une ressource : la récolter, ou savoir quel outil aller chercher. */
function Beside({ resource, save }: { resource: NonNullable<StreetHud["beside"]>; save: StreetHud["save"] }) {
  const tool = missingFor(save, resource.id);
  if (tool) return <ToolHint tool={tool} />;
  return <GatherRing resource={resource.id} growth={resource.growth} level={levelOf(save.xp)} onStrike={(neat) => { orders.cut = neat; }} />;
}
function Game({ hud }: { hud: StreetHud }) {
  const { save, place, shout } = hud, busy = isBusy(hud), next = nextTrack(save);
  if (hud.film !== null) return <Cinema text={hud.film} voice={hud.filmVoice} level={hud.save.level} />;
  return (
    <>
      <LookPad />
      {!hud.fishing && <Purse hud={hud} />}
      {!busy && <Guide goal={goalText(save, place)} level={save.level} swap={TRACKS[next]} onSwap={() => store({ ...save, track: next })} />}
      {hud.foe !== null && !busy && <div className="st-foe"><b>{hud.foeName}</b><progress max={1} value={hud.foe} aria-label={`Vie : ${hud.foeName}`} /></div>}
      {shout && <p className="st-shout" role="status">{shout}</p>}
      {!busy && <p className="st-gauge">{hud.fps ? `${Math.round(hud.fps)} images/s · au pire ${Math.round(hud.worst)}` : "Mesure en cours"} · {hud.api} · qualité {QUALITY[hud.tier]}</p>}
      <Screens hud={hud} />
      {!busy && <Stick />}
      {!busy && !hud.near && hud.beside && <Beside resource={hud.beside} save={save} />}
      {!busy && <Actions hud={hud} />}
    </>
  );
}

/** La ville médiévale : histoire, livraisons à énigmes, chasse, récolte et pêche. */
export function Street() {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useStreet();
  useKeyboard();
  useEffect(() => {
    let stop: (() => void) | null = null, gone = false;
    tell({ save: readSave() });
    const hide = (): void => { if (document.hidden) { hush(); music(null); } else if (streetNow().playing) music(streetNow().place === "wild" ? "chasse" : "village"); };
    document.addEventListener("visibilitychange", hide);
    import("../ui/street/stage").then(async ({ startStreet }) => {
      if (gone || !canvas.current) return;
      const stage = await startStreet(canvas.current, wishes());
      if (gone) stage.stop(); else stop = stage.stop;
    }).catch(() => tell({ status: "failed" }));
    return () => { gone = true; document.removeEventListener("visibilitychange", hide); hush(); music(null); stop?.(); resetStreet(); };
  }, []);
  useEffect(() => {
    if (!hud.playing) return;
    const timer = setInterval(keepCamp, 30_000);
    return () => { clearInterval(timer); };
  }, [hud.playing]);
  if (hud.status === "failed") return <main className="st-failed"><h1>La rue ne s'affiche pas</h1><p>Cet appareil ou cette connexion a du mal avec la 3D. Recharge la page pour réessayer.</p></main>;
  return (
    <main className="st-page">
      <canvas ref={canvas} aria-label="Ville médiévale en 3D" />
      {hud.playing ? <Game hud={hud} /> : <Welcome part={hud.part} ready={hud.status === "ready"} save={hud.save} />}
    </main>
  );
}
