import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { heroStrength, levelFor, monsterAt, type HeroKind } from "@objectif-enfant/core";
import { api, ApiError } from "../data/api";
import type { Hero } from "../data/types";
import { Bar, celebrate, chime, Modal } from "../ui/components";
import { plural } from "../ui/format";
import { evolutionNews, fightStatus, heroMood, heroSheet, monsterName, type HeroSheet } from "../ui/hero";
import type { HeroStage } from "../ui/hero3d/stage";
import { levelView } from "../ui/progress";
import { HeroChoice } from "./HeroChoice";
import { HeroFight } from "./HeroFight";
import { HeroScene } from "./HeroScene";
import "./hero.css";

/** Le camp du royaume n'est chargé qu'ici : il apporte les règles du grand jeu. */
const HeroCamp = lazy(() => import("./HeroCamp"));
const SEEN_HERO_KEY = "oe.kid.seenHeroLevel";

interface KidHeroProps { hero: Hero | null; xp: number; onHero: (hero: Hero) => void; show: (text: string) => void }
type Evolution = NonNullable<ReturnType<typeof evolutionNews>>;

/** Niveaux gagnés depuis la dernière visite : à fêter une seule fois. */
function useEvolution(hero: Hero | null, xp: number): [Evolution | null, () => void] {
  const [news, setNews] = useState<Evolution | null>(null);
  const kind = hero?.kind;
  useEffect(() => {
    if (!kind) return;
    const { level } = levelFor(xp);
    const seen = localStorage.getItem(SEEN_HERO_KEY);
    const fresh = seen === null ? null : evolutionNews(kind, Number(seen), xp);
    localStorage.setItem(SEEN_HERO_KEY, String(level));
    if (fresh) setNews(fresh);
  }, [kind, xp]);
  return [news, useCallback(() => setNews(null), [])];
}

/** L'onglet « Héros » : le choix du personnage, son camp, ou un combat. Rien ici ne donne ni ne retire de points. */
export function KidHero({ hero, xp, onHero, show }: KidHeroProps) {
  const [mode, setMode] = useState<"camp" | "fight" | "change">("camp");
  const [news, closeNews] = useEvolution(hero, xp);

  /** Envoie une action ; rend vrai si elle a réussi, sinon dit pourquoi. */
  const act = async (call: Promise<{ hero: Hero }>): Promise<boolean> => {
    try {
      onHero((await call).hero);
      return true;
    } catch (e) {
      show(e instanceof ApiError ? e.message : "Oups");
      return false;
    }
  };
  const choose = async (kind: HeroKind, name: string) => {
    if (await act(api.chooseHero(kind, name))) setMode("camp");
  };
  const win = async (rank: number) => {
    const beaten = monsterAt(rank);
    if (await act(api.heroWin(rank))) {
      celebrate();
      chime();
      show(`Victoire contre ${monsterName(beaten)} ! ${plural(rank + 1, "victoire")} en tout.`);
    }
    setMode("camp");
  };

  if (!hero) return <HeroChoice hero={null} xp={xp} onChoose={choose} />;
  if (mode === "change") return <HeroChoice hero={hero} xp={xp} onChoose={choose} onCancel={() => setMode("camp")} />;
  if (mode === "fight") return <HeroFight hero={hero} xp={xp} onWin={win} onLeave={() => setMode("camp")} />;
  return (
    <>
      <Camp hero={hero} xp={xp} act={act} party={news !== null} onFight={() => setMode("fight")} onChange={() => setMode("change")} />
      {news && <EvolutionModal hero={hero} news={news} onClose={closeNews} />}
    </>
  );
}

function EvolutionModal({ hero, news, onClose }: { hero: Hero; news: Evolution; onClose: () => void }) {
  return (
    <Modal title={news.evolved ? "Ton héros évolue !" : "Ton héros progresse !"} onClose={onClose}>
      {news.evolved && <p><b>{hero.name}</b> devient <b>{news.title}</b>, avec un nouvel équipement.</p>}
      {news.skills.length > 0 && <p>{news.skills.length > 1 ? "Nouvelles techniques" : "Nouvelle technique"} : <b>{news.skills.join(", ")}</b>.</p>}
      <p className="muted small">C'est grâce aux points que tu as gagnés. Bravo !</p>
      <button type="button" className="btn gold block" onClick={onClose}>Continuer l'aventure</button>
    </Modal>
  );
}

interface CampProps { hero: Hero; xp: number; act: (call: Promise<{ hero: Hero }>) => Promise<boolean>; party: boolean; onFight: () => void; onChange: () => void }

function Camp({ hero, xp, act, party, onFight, onChange }: CampProps) {
  const sheet = heroSheet(hero.kind, xp);
  const scene = useRef<HeroStage | null>(null);
  const partying = useRef(party);
  partying.current = party;
  const ready = useCallback((s: HeroStage | null) => {
    scene.current = s;
    if (partying.current) s?.shine();
  }, []);
  useEffect(() => { if (party) { scene.current?.shine(); celebrate(); } }, [party]);
  const world = monsterAt(hero.victories).world;

  const feed = async () => { if (await act(api.heroFeed())) scene.current?.play("eat"); };
  return (
    <div className="h-camp">
      <div className="h-window">
        <HeroScene kind={hero.kind} stage={sheet.stage} world={world} sleeping={hero.sleeping} onReady={ready} onTap={() => scene.current?.play("jump")} label={`${hero.name}, ${sheet.title}`} />
        <div className="h-plate">
          <h2>{hero.name}</h2>
          <span>{sheet.title}</span>
        </div>
        {hero.sleeping && <span className="h-zzz" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>}
      </div>
      <section className="h-panel" aria-label="S'occuper de mon héros">
        <p className="h-mood" role="status">{heroMood(hero)}</p>
        <Gauge name="Repas" value={hero.fullness} tone="food" />
        <Gauge name="Énergie" value={hero.energy} tone="energy" />
        <div className="h-care">
          <button type="button" className="btn mint" disabled={hero.sleeping} onClick={() => void feed()}>Donner à manger</button>
          {hero.sleeping
            ? <button type="button" className="btn ghost" onClick={() => void act(api.heroWake())}>Réveiller</button>
            : <button type="button" className="btn ghost" onClick={() => void act(api.heroSleep())}>Faire dormir</button>}
        </div>
      </section>
      <NextFight hero={hero} xp={xp} onFight={onFight} />
      <Suspense fallback={null}><HeroCamp /></Suspense>
      <Growth xp={xp} sheet={sheet} />
      <Skills sheet={sheet} />
      <button type="button" className="btn ghost small h-change" onClick={onChange}>Changer de héros ou de nom</button>
    </div>
  );
}

function Gauge({ name, value, tone }: { name: string; value: number; tone: "food" | "energy" }) {
  return (
    <div className={`h-gauge ${tone}`} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <span>{name}</span><Bar value={value} max={100} /><b>{value} %</b>
    </div>
  );
}

function NextFight({ hero, xp, onFight }: { hero: Hero; xp: number; onFight: () => void }) {
  const monster = monsterAt(hero.victories);
  const status = fightStatus(hero, xp);
  return (
    <section className={`h-panel h-next${monster.boss ? " boss" : ""}`} aria-label="Prochain combat">
      <h3>{monsterName(monster)}</h3>
      <p>{status.text}</p>
      <button type="button" className="btn coral block h-big" disabled={!status.ready} onClick={onFight}>Combattre</button>
      <p className="muted small">{hero.victories === 0 ? "Pas encore de victoire" : `${plural(hero.victories, "monstre")} ${hero.victories > 1 ? "battus" : "battu"}`} · Force {heroStrength(xp)}</p>
    </section>
  );
}

function Growth({ xp, sheet }: { xp: number; sheet: HeroSheet }) {
  const level = levelView({ xp });
  return (
    <section className="h-panel h-growth" aria-label="Son évolution">
      <h3>Niveau {level.level}</h3>
      <Bar value={level.into} max={level.span} />
      <p>Encore {plural(level.left, "point")} pour le niveau {level.level + 1}.</p>
      {sheet.next && <p className="h-tease">Au niveau {sheet.next.level}, ton héros devient <b>{sheet.next.title}</b> (dans {plural(sheet.next.points, "point")}).</p>}
      <p className="muted small">Chaque point gagné donne une pièce pour ta cagnotte et un point d'expérience pour ton héros. Dépenser tes pièces ne l'affaiblit jamais.</p>
    </section>
  );
}

function Skills({ sheet }: { sheet: HeroSheet }) {
  return (
    <section className="h-panel" aria-label="Ses techniques">
      <h3>Ses techniques</h3>
      <ol className="h-skills">
        {sheet.skills.map((s) => <li key={s.name} className={s.known ? "known" : ""}><b>{s.known ? s.name : "???"}</b><span>{s.known ? "Apprise" : `Niveau ${s.level}`}</span></li>)}
      </ol>
    </section>
  );
}
