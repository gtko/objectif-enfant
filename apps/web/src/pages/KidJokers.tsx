import type { Week } from "../data/types";
import { artValue } from "../ui/art";
import { Art } from "../ui/components";
import { jokerText } from "../ui/positive";

interface JokerCardProps { jokers: Week["jokers"] | undefined; privilege: string; daily: boolean }

/** Mes jokers : le petit compteur de la méthode positive, remis à neuf à chaque période et lié à un privilège. Jamais de points en jeu. */
export function JokerCard({ jokers, privilege, daily }: JokerCardProps) {
  if (!jokers || jokers.total === 0) return null;
  const out = jokers.left === 0;
  return (
    <section className={`k-jokers${out ? " out" : ""}`} aria-label="Mes jokers">
      <Art value={artValue(out ? "mascot-think" : "mascot-wave")} size={56} />
      <div className="k-streak-text">
        <ol className="k-joker-row" aria-label={`${jokers.left} sur ${jokers.total}`}>
          {Array.from({ length: jokers.total }, (_, i) => <li key={i} className={i < jokers.left ? "on" : "off"}>★</li>)}
        </ol>
        <p>{jokerText(jokers, privilege, daily)}</p>
      </div>
    </section>
  );
}
