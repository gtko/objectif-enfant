import { useEffect, useRef } from "react";
import { Icon, JUMP, LookPad, press, Stick, useKeyboard } from "../ui/Pads";
import type { Tier } from "../ui/street/gauge";
import { resetStreet, type StreetHud, tell, useStreet } from "../ui/street/link";
import { answer, GOALS, NAMES, talk } from "../ui/street/story";
import "./world.css";
import "./street.css";

const QUALITY: Readonly<Record<Tier, string>> = { high: "belle", medium: "moyenne", low: "légère" };
const TALK = "M4 4h16v11H11l-5 5v-5H4z";

/** Réglages d'essai dans l'adresse : `?qualite=high|medium|low` et `?webgpu`. WebGL 2 d'office : c'est le seul rendu vérifié pour l'instant. */
function wishes(): { tier?: Tier | undefined; webgl: boolean } {
  const query = new URLSearchParams(window.location.search), tier = query.get("qualite");
  return { webgl: !query.has("webgpu"), tier: tier === "high" || tier === "medium" || tier === "low" ? tier : undefined };
}

function Speech({ line, story }: Pick<StreetHud, "line" | "story">) {
  if (!line) return null;
  return (
    <div className="st-speech" role="dialog" aria-label={line.who}>
      <strong>{line.who}</strong>
      <p>{line.text}</p>
      <div className="st-choices">
        {line.choices?.map((choice) => <button key={choice.label} type="button" className="btn gold" onClick={() => tell(answer(story, choice))}>{choice.label}</button>)}
        {!line.choices && <button type="button" className="btn gold" onClick={() => tell({ line: null })}>Continuer</button>}
      </div>
    </div>
  );
}
function Loading({ part }: { part: number }) {
  const percent = Math.round(part * 100);
  return (
    <div className="st-loading" role="status">
      <h1>La rue des Boulangers</h1>
      <progress max={100} value={percent} aria-label="Chargement" />
      <p>{percent < 100 ? "On installe les étals…" : "On allume le four…"}</p>
    </div>
  );
}

/** Rue témoin : un bout de ville à la qualité finale, à essayer sur la tablette avant de construire le reste. */
export function Street() {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useStreet();
  useKeyboard();
  useEffect(() => {
    let stop: (() => void) | null = null, gone = false;
    import("../ui/street/stage").then(async ({ startStreet }) => {
      if (gone || !canvas.current) return;
      const stage = await startStreet(canvas.current, wishes());
      if (gone) stage.stop(); else stop = stage.stop;
    }).catch(() => tell({ status: "failed" }));
    return () => { gone = true; stop?.(); resetStreet(); };
  }, []);
  if (hud.status === "failed") return <main className="st-loading"><h1>La rue ne s'affiche pas</h1><p>Cet appareil ou cette connexion a du mal avec la 3D. Recharge la page pour réessayer.</p></main>;
  return (
    <main className="st-page">
      <canvas ref={canvas} aria-label="Rue médiévale en 3D" />
      {hud.status === "loading" ? <Loading part={hud.part} /> : (
        <>
          <LookPad />
          <p className="st-goal">{GOALS[hud.story.step]}</p>
          <p className="st-gauge">{hud.fps ? `${Math.round(hud.fps)} images/s · au pire ${Math.round(hud.worst)}` : "Mesure en cours"} · {hud.api} · qualité {QUALITY[hud.tier]}</p>
          <Speech line={hud.line} story={hud.story} />
          {!hud.line && <Stick />}
          {!hud.line && (
            <div className="w-actions">
              {hud.near && <button type="button" className="st-talk" onClick={() => tell(talk(hud.story, hud.near ?? ""))}><Icon d={TALK} /><span>{NAMES[hud.near]}</span></button>}
              <button type="button" className="w-jump" aria-label="Sauter" {...press("jump")}><Icon d={JUMP} /></button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
