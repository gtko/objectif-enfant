/** Niveau du héros et chemin vers le suivant ; après le dernier, vers la prochaine étoile. On le touche pour choisir ses bonus. */
import { tell } from "./link";
import { freeStars, starShare } from "./late/stars";
import type { Save } from "./quest";
import { levelOf, shareOf, TOP } from "./tale/ranks";

export function Rank({ save }: { save: Save }) {
  const level = levelOf(save.xp), free = freeStars(save);
  return (
    <button type="button" className="st-rank" aria-label={free ? `Niveau ${level}, ${free} étoile${free > 1 ? "s" : ""} à choisir` : `Niveau ${level}`} onClick={() => tell({ panel: "stars" })}>
      <b>{level}</b>
      <progress max={1} value={level < TOP ? shareOf(save.xp) : starShare(save.xp)} aria-label="Expérience vers la suite" />
      {free > 0 && <i aria-hidden="true">★</i>}
    </button>
  );
}
