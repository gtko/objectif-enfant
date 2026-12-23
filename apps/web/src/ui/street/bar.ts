/** Une seule barre pour toute l'attente : les fichiers, les images, puis le décor qui se prépare. Elle est pleine quand on peut vraiment jouer. */

/** Place de chaque étape dans la barre, d'après le temps qu'elle prend. */
const STEPS = { files: [0, 0.45], paint: [0.45, 0.1], show: [0.55, 0.45] } as const;
export type Phase = keyof typeof STEPS;
export interface Bar { /** Avancement de cette étape, de 0 à 1. La barre ne recule jamais. */ at(phase: Phase, part: number): void; /** Ce qu'il reste à préparer ; le plus grand reste vu fait le tout. */ left(count: number): void }
export function openBar(say: (part: number) => void): Bar {
  let full = 0, most = 1;
  const at = (phase: Phase, part: number): void => {
    const [from, long] = STEPS[phase], next = from + long * Math.min(1, Math.max(0, part));
    if (next <= full) return;
    full = next;
    say(full);
  };
  return { at, left: (count) => { most = Math.max(most, count); at("show", 1 - count / most); } };
}
