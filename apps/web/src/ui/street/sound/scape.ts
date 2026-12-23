/** Musique, ambiances et bruits de pas : tout entre et sort en fondu, et s'efface quand quelqu'un parle. */
import { muted } from "../../scene/sound";
import { speaking } from "../voice";
import { bedOf, type Floor, type Jukebox, type Scene, START, stepFile, turnTo, type Tune } from "./score";

interface Track { file: string; sound: HTMLAudioElement; level: number }
/** Force de chaque air : le combat reste derrière les bruits de l'épée. */
const LOUD: Readonly<Record<Tune, number>> = { village: 0.13, place: 0.15, desert: 0.15, chasse: 0.13 };
const BED = 0.3, /** Part gardée pendant une voix. */ UNDER = 0.35, /** Fin d'une ambiance : la suivante entre par-dessus, on n'entend pas la boucle. */ OVERLAP = 3;

let tracks: Track[] = [], box: Jukebox = START, stepped = "", steps = 0;

function start(file: string, volume: number): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  const sound = new Audio(`/rue/son/${file}.mp3`);
  sound.volume = volume;
  sound.play()?.catch(() => undefined);
  return sound;
}
/** Fait durer un son : le relance avant sa fin pour une ambiance, le laisse finir pour un air. */
function keep(file: string, loops: boolean): Track | null {
  const now = tracks.filter((t) => t.file === file).at(-1);
  if (now && !(loops && now.sound.currentTime > now.sound.duration - OVERLAP)) return now;
  const sound = start(file, 0);
  if (!sound) return null;
  const made = { file, sound, level: 0 };
  tracks.push(made);
  return made;
}
/** À chaque image du jeu : les bons sons montent, les autres descendent puis s'arrêtent. */
export function hear(scene: Scene, dt: number): void {
  if (muted()) { quiet(); return; }
  const air = tracks.find((t) => t.file === box.tune), ended = air?.sound.ended ?? false;
  box = turnTo(box, scene, { dt, ended, luck: Math.random() });
  const bed = keep(`lieu-${bedOf(scene)}`, true), tune = box.tune && keep(box.tune, false), soft = speaking() ? UNDER : 1;
  tracks = tracks.filter((t) => {
    const want = t === tune && box.tune ? LOUD[box.tune] * soft : t === bed ? BED * soft : 0;
    // Un combat s'annonce vite ; le reste change en deux ou trois secondes.
    t.level += (want - t.level) * Math.min(1, dt * (scene.fight ? 1.8 : 0.8));
    t.sound.volume = Math.max(0, Math.min(1, t.level));
    const over = t.sound.ended || (want === 0 && t.level < 0.004);
    if (over) t.sound.pause();
    return !over;
  });
}
/** Coupe tout : son éteint, onglet caché ou jeu fermé. */
export function quiet(): void {
  for (const { sound } of tracks) sound.pause();
  tracks = [];
  box = START;
}
/** Un pas, léger et un peu différent à chaque fois. */
export function tread(floor: Floor): void {
  if (muted()) return;
  stepped = stepFile(floor, stepped, Math.random());
  const sound = start(stepped, 0.09 + (steps++ % 2) * 0.02 + Math.random() * 0.02);
  if (sound) sound.playbackRate = 0.93 + Math.random() * 0.14;
}
