/** Les étoiles du héros et la tour des nuages : ce que l'on gagne une fois l'histoire finie. */
import { chooseStar, tell } from "../link";
import type { Save } from "../quest";
import { TOP, levelOf } from "../tale/ranks";
import { canPick, freeStars, PICKS, type Pick, starShare, starsOf } from "./stars";
import { floorNow, towerOpen } from "./tower";

const BONUS: Readonly<Record<Pick, readonly [name: string, note: string, sign: string]>> = { heart: ["Un cœur", "Un cœur de plus dehors", "♥"], power: ["Plus de force", "Chaque coup compte davantage", "★"], purse: ["Belle bourse", "Un écu de plus par bête", "●"] };
export function StarPanel({ save }: { save: Save }) {
  const free = freeStars(save), top = levelOf(save.xp) >= TOP, open = towerOpen(save);
  return (
    <div className="st-shop st-stars" role="dialog" aria-label="Les étoiles du héros">
      <header>
        <h2>Les étoiles du héros</h2>
        <span>{starsOf(save.xp)} ★</span>
        <button type="button" className="btn" onClick={() => tell({ panel: null })}>Fermer</button>
      </header>
      <p>{!top ? `Atteins le niveau ${TOP} pour gagner ta première étoile.` : free ? `Tu as ${free} étoile${free > 1 ? "s" : ""} à dépenser. Choisis !` : "Joue encore pour gagner la prochaine étoile."}</p>
      {top && <progress max={1} value={starShare(save.xp)} aria-label="Prochaine étoile" />}
      <ul>
        {PICKS.map((pick) => (
          <li key={pick}>
            <b className={pick} aria-hidden="true">{BONUS[pick][2]}</b>
            <strong>{BONUS[pick][0]}</strong>
            <small>{BONUS[pick][1]} · tu en as {save.picks[pick]}</small>
            <button type="button" className="btn gold" disabled={!canPick(save, pick)} aria-label={`Choisir : ${BONUS[pick][0]}`} onClick={() => chooseStar(pick)}>Choisir</button>
          </li>
        ))}
      </ul>
      <footer>
        <p>{open ? `La tour des nuages : étage ${floorNow(save)}. Tous les 5 étages, un grand monstre t'attend.` : "La tour des nuages s'ouvrira à la fin de l'histoire."}</p>
        {open && <button type="button" className="btn gold" onClick={() => chooseStar(null)}>Monter à la tour</button>}
      </footer>
    </div>
  );
}
