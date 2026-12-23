/** Bruitages du jeu, joués par le navigateur sans fichier audio. */
import type { Cue } from "./game";

const MUTE_KEY = "oe.sound";
export const muted = (): boolean => localStorage.getItem(MUTE_KEY) === "off";
export const setMuted = (off: boolean): void => localStorage.setItem(MUTE_KEY, off ? "off" : "on");

/** Une note : départ (s), fréquences de début et de fin, durée, volume, timbre. */
export type Note = readonly [at: number, from: number, to: number, long: number, volume: number, wave: OscillatorType];
export const TUNES: Readonly<Record<Cue, readonly Note[]>> = {
  gem: [[0, 1175, 1175, 0.09, 0.1, "triangle"], [0.07, 1760, 1760, 0.22, 0.12, "triangle"]],
  jump: [[0, 260, 620, 0.17, 0.09, "sine"]],
  land: [[0, 150, 60, 0.1, 0.12, "sine"]],
  swing: [[0, 700, 180, 0.12, 0.05, "sawtooth"]],
  hit: [[0, 240, 90, 0.12, 0.16, "square"]],
  pop: [[0, 320, 900, 0.1, 0.14, "square"], [0.09, 1320, 1320, 0.2, 0.1, "triangle"]],
  chest: [523, 659, 784, 1047].map((f, i): Note => [i * 0.1, f, f, 0.28, 0.13, "triangle"]),
  all: [523, 659, 784, 1047, 1319, 1568].map((f, i): Note => [i * 0.12, f, f, 0.4, 0.14, "triangle"]),
};

let audio: AudioContext | null = null;
export function playCue(name: Cue): void {
  if (muted() || !window.AudioContext) return;
  try {
    audio ??= new window.AudioContext();
    if (audio.state === "suspended") void audio.resume();
    for (const [at, from, to, long, volume, wave] of TUNES[name]) {
      const start = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + long);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + long);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + long + 0.02);
    }
  } catch {
    /* le son est un plus : jamais une erreur */
  }
}
