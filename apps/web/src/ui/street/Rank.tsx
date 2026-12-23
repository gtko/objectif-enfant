/** Niveau du héros et chemin vers le suivant. */
import { levelOf, shareOf } from "./tale/ranks";

export function Rank({ xp }: { xp: number }) {
  return (
    <span className="st-rank">
      <b aria-label={`Niveau ${levelOf(xp)}`}>{levelOf(xp)}</b>
      <progress max={1} value={shareOf(xp)} aria-label="Expérience vers le niveau suivant" />
    </span>
  );
}
