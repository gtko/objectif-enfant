/** Voix enregistrées, bouches en rythme, musique et bruitages. Le son est un plus : il ne provoque jamais d'erreur. */
import { muted } from "../scene/sound";
import type { Npc } from "./missions";
import mouths from "./mouths.json";

const BASE = "/rue/";
/** Ouverture des lèvres mesurée sur l'enregistrement, 20 fois par seconde. */
const RATE = 20;
const LOUD = { village: 0.2, chasse: 0.26 } as const;
export type Tune = keyof typeof LOUD;
export type Noise = "pas" | "gelee" | "grogne" | "epee" | "coup" | "ecus" | "cueille" | "plouf";
export interface Lips { /** De 0 (fermée) à 1. */ open: number; /** 0 ronde, 1 ouverte, 2 étirée. */ shape: number }

/** Le conteur parle sans être là ; le dragon et le roi n'existent que dans les cinématiques. */
export type Teller = Npc | "conteur" | "braise" | "king";

let speech: { who: Teller; file: string; from: number; sound: HTMLAudioElement | null } | null = null;
let song: { name: Tune; sound: HTMLAudioElement } | null = null;

function start(url: string, volume: number, loop = false): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  const sound = new Audio(BASE + url);
  sound.volume = volume;
  sound.loop = loop;
  sound.play()?.catch(() => undefined);
  return sound;
}
/** La musique s'efface quand quelqu'un parle. */
function duck(): void { if (song) song.sound.volume = LOUD[song.name] * (speech?.sound ? 0.35 : 1); }

export function hush(): void {
  speech?.sound?.pause();
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  speech = null;
  duck();
}
export function say(file: string, who: Teller): void {
  hush();
  speech = { who, file, from: performance.now(), sound: muted() ? null : start(`voix/${file}.mp3`, 1) };
  duck();
}
/** Bouche d'un habitant à cet instant ; `null` s'il se tait. */
export function lipsOf(who: Npc): Lips | null {
  if (speech?.who !== who) return null;
  const heard = speech.sound ? speech.sound.currentTime : (performance.now() - speech.from) / 1000;
  const code = (mouths as Readonly<Record<string, string>>)[speech.file]?.charCodeAt(Math.floor(heard * RATE));
  return code === undefined || Number.isNaN(code) ? null : { open: Math.floor((code - 97) / 3) / 7, shape: (code - 97) % 3 };
}

/** Où en est l'enregistrement, en secondes ; `null` s'il ne joue pas. Sans le son, le texte défile quand même. */
export function heardOf(file: string): number | null {
  if (speech?.file !== file) return null;
  if (speech.sound) return speech.sound.ended ? null : speech.sound.currentTime;
  const heard = (performance.now() - speech.from) / 1000;
  return heard > lengthOf(file) ? null : heard;
}
/** Répète un seul mot de la phrase. */
export function repeat(file: string, [from, to]: readonly [number, number]): void {
  if (muted()) return;
  hush();
  const sound = start(`voix/${file}.mp3#t=${Math.max(0, from - 0.03).toFixed(2)},${(to + 0.05).toFixed(2)}`, 1);
  speech = { who: "conteur", file, from: performance.now(), sound };
  duck();
}

/** Durée d'une phrase enregistrée, en secondes. */
export const lengthOf = (file: string): number => ((mouths as Readonly<Record<string, string>>)[file]?.length ?? 0) / RATE;

export function music(name: Tune | null): void {
  if (song && song.name === name) { if (!muted()) song.sound.play()?.catch(() => undefined); return; }
  song?.sound.pause();
  const sound = name && !muted() ? start(`son/${name}.mp3`, LOUD[name], true) : null;
  song = name && sound ? { name, sound } : null;
  duck();
}
export function sfx(name: Noise, volume = 0.6): void { if (!muted()) start(`son/${name}.mp3`, volume); }
