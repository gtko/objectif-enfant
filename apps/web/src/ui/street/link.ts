/** Lien entre l'écran de la rue et le monde 3D. Aucune dépendance à three.js : l'écran s'affiche tout de suite. */
import { useSyncExternalStore } from "react";
import { craft, newlyReady } from "./forge/forge";
import type { Tier } from "./gauge";
import type { Spot } from "./ground";
import type { Place, Target } from "./guide";
import { type Find, openStarChest, wish } from "./late/chest";
import { type Pick, pickStar, starsOf } from "./late/stars";
import type { Npc } from "./missions";
import { type Act, FRESH as FRESH_SAVE, type Line, type Save, type Turn } from "./quest";
import type { Biome } from "./recolte/catalogue";
import type { Catch } from "./recolte/fishing";
import type { TownId } from "./region/atlas";
import { keepSave } from "./save";
import { goodOf, heartsOf, sellAll, trade } from "./shop";
import { isFull, land } from "./tale/gains";
import { learnt, type SkillId, SKILLS } from "./skills/skills";
import { help, type Job, leaveCamp, openChest, type Prize } from "./tale/camp";
import { levelOf } from "./tale/ranks";
import type { SceneId } from "./tale/scenes";
import { act, meet, questNow } from "./tale/story";
import { hush, say, sfx } from "./voice";
import type { Reach } from "./wild/harvest";

/** L'habitant assez proche pour lui parler. */
export type Near = Npc | null;
export interface StreetHud {
  status: "loading" | "ready" | "failed";
  /** L'enfant a appuyé sur « Jouer ». */
  playing: boolean;
  /** Avancement du chargement, de 0 à 1. */
  part: number;
  near: Near; place: Place;
  save: Save; line: Line | null; shop: boolean;
  /** Écran ouvert par-dessus le jeu. */
  panel: "bag" | "map" | "chest" | "stars" | "book" | "forge" | null;
  hearts: number;
  /** Secondes avant de pouvoir refaire sa technique. */
  wait: number;
  /** Vie de la bête combattue, de 0 à 1, et son nom ; `null` hors combat. */
  foe: number | null; foeName: string;
  /** Ressource à portée de main ; eau où pêcher ; pêche en cours. */
  beside: Reach | null; shore: Biome | null; fishing: Biome | null;
  /** Une cinématique : sous-titre du moment, vide entre deux phrases. */
  film: string | null; /** Enregistrement du sous-titre. */ filmVoice: string;
  /** Annonce brève au milieu de l'écran. */
  shout: string | null;
  api: string; tier: Tier; fps: number; worst: number;
}
const FRESH: StreetHud = {
  status: "loading", playing: false, part: 0, near: null, place: "town", save: FRESH_SAVE, line: null, shop: false, panel: null, hearts: 4, wait: 0, foe: null, foeName: "",
  beside: null, shore: null, fishing: null, film: null, filmVoice: "", shout: null, api: "", tier: "high", fps: 0, worst: 0,
};
let hud = FRESH;
const watchers = new Set<() => void>();
export const streetNow = (): StreetHud => hud;
/** Les écrans ne sont prévenus que si quelque chose change. */
export function tell(next: Partial<StreetHud>): void {
  if (Object.entries(next).every(([key, value]) => hud[key as keyof StreetHud] === value)) return;
  hud = { ...hud, ...next };
  watchers.forEach((run) => run());
}
/** Demandes de l'écran, que le monde 3D lit à l'image suivante. */
export const orders: { /** Coup de récolte, au bon moment ou non. */ cut: boolean | null; travel: TownId | null; skip: boolean; /** Lancer sa technique. */ skill: boolean; /** Cinématique à revoir. */ replay: SceneId | null; /** Ligne de pêche à montrer. */ line: Catch | null } = { cut: null, travel: null, skip: false, skill: false, replay: null, line: null };
export function resetStreet(): void { Object.assign(orders, { cut: null, travel: null, skip: false, skill: false, replay: null, line: null }); tell(FRESH); }
const watch = (run: () => void): (() => void) => { watchers.add(run); return () => { watchers.delete(run); }; };
export const useStreet = (): StreetHud => useSyncExternalStore(watch, streetNow);
/** Le héros est occupé : il ne marche pas. */
export const isBusy = ({ line, shop, panel, fishing, film }: StreetHud): boolean => line !== null || shop || panel !== null || fishing !== null || film !== null;

/** Garde la partie sur l'appareil et prévient l'écran. */
export function store(save: Save): void {
  const before = hud.save;
  if (save === before) return;
  if (save.coins > before.coins) sfx("ecus");
  keepSave(save);
  tell({ save });
  if (hud.playing) celebrate(before, save);
}
/** Annonce ce que la partie vient de gagner ; la nouvelle la plus importante passe en dernier et reste affichée. */
function celebrate(before: Save, save: Save): void {
  const quest = questNow(before), plan = goodOf(newlyReady(before, save)?.id), skill = learnt(save).find((id) => !learnt(before).includes(id)), level = levelOf(save.xp);
  if (save.tale > before.tale && quest) tell({ shout: `Quête réussie : ${quest.name}` });
  if (starsOf(save.xp) > starsOf(before.xp)) tell({ shout: "Une étoile de plus ! Touche ton niveau pour choisir" });
  if (plan) tell({ shout: `La forge peut fabriquer : ${plan.name} !` });
  if (level > levelOf(before.xp)) { sfx("ecus"); tell({ shout: `Niveau ${level} !`, hearts: heartsOf(save) }); }
  if (skill) tell({ shout: `Nouvelle technique : ${SKILLS[skill].name} !` });
}
function follow({ save, line, event }: Turn): void {
  store(save);
  tell({ line, shop: event === "shop" });
  if (line) say(line.voice, line.teller ?? line.who); else hush();
}
export const speakTo = (who: Npc): void => follow(meet(hud.save, who));
export const pick = (what: Act): void => follow(act(hud.save, what));
export const buy = (id: string): void => store(trade(hud.save, id));
/** Fabrique un objet à la forge d'Aldric. */
export function make(id: string): void {
  const before = hud.save;
  store(craft(before, id));
  if (hud.save !== before) sfx("ecus");
}
export const sellLoot = (): void => store(sellAll(hud.save));
/** Revoir une cinématique du livre : l'histoire n'avance pas. */
export function replay(id: SceneId): void { orders.replay = id; tell({ panel: null }); }
/** Un coffre étoilé : ce qu'il contenait, ou rien si l'on ne peut pas l'ouvrir. */
export function openSurprise(): Find | null {
  const { save, find } = openStarChest(hud.save, Math.random(), Math.random());
  store(save);
  if (find) sfx("ecus");
  return find;
}
/** La technique que lancera le bouton. */
export const chooseSkill = (skill: SkillId): void => store({ ...hud.save, skill });
export const wishFor = (id: string): void => store(wish(hud.save, id));
/** Dépense une étoile ; sans choix, on part pour la tour des nuages. */
export const chooseStar = (pick: Pick | null): void => { if (pick) store(pickStar(hud.save, pick)); else { store({ ...hud.save, track: "tower" }); tell({ panel: null }); } };
/** Fin d'une partie de pêche ; le poisson va dans le sac. */
export function endFishing(haul: { fish: string; cm: number } | null): void {
  const full = haul && isFull(hud.save);
  tell({ fishing: null, ...(full ? { shout: "Ton sac est plein ! Mélusine achète les poissons" } : {}) });
  orders.line = null;
  if (haul) store(land(hud.save, haul));
}
/** Le camp : choisir le travail, donner un coup de main, vider le coffre. */
export const sendHero = (job: Job): void => store({ ...hud.save, camp: { ...hud.save.camp, job, since: hud.save.camp.since || Date.now() } });
export const helpHero = (): void => store({ ...hud.save, camp: help(hud.save.camp, Date.now()) });
export function emptyChest(): { prizes: Prize[]; coins: number } {
  const { save, prizes, coins } = openChest(hud.save, Date.now());
  store(save);
  return { prizes, coins };
}
/** Tant que l'enfant joue, le camp attend ; le travail reprend quand il s'en va. */
export const keepCamp = (): void => store(leaveCamp(hud.save, Date.now()));
/** Boit une potion : deux cœurs de plus. */
export function drink(): void {
  const { save, hearts } = hud, full = heartsOf(save);
  if (save.potions < 1 || hearts >= full) return;
  store({ ...save, potions: save.potions - 1 });
  tell({ hearts: Math.min(full, hearts + 2) });
}
/** Ce que dessinent la boussole et la mini-carte ; mis à jour à chaque image, sans passer par React. */
export const radar: { hero: Spot; heading: number; yaw: number; target: Target | null; /** Point à viser. */ way: Spot | null; /** Montrer le chemin par terre. */ trail: boolean; folks: readonly Spot[]; beasts: readonly Spot[]; houses: readonly number[][] } = { hero: { x: 0, z: 0 }, heading: 0, yaw: 0, target: null, way: null, trail: false, folks: [], beasts: [], houses: [] };
