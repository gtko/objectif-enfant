import type { PointEvent } from "../data/types";
import { plural } from "../ui/format";

/** Montants proposés pour une bonne action : un appui envoie tout de suite ce nombre de points. */
export const BONUS_POINTS = [1, 2, 3, 5] as const;

/** Précision ajoutée au message quand le plafond de la période a rogné les points choisis, sinon rien. */
export const cappedText = (asked: number, event: Pick<PointEvent, "kind" | "delta">): string =>
  event.kind === "bonus" && event.delta < asked ? ` (plafond atteint, ${asked} demandés)` : "";

interface BonusPointsProps {
  /** Ce qui est récompensé, lu par les lecteurs d'écran : « Mettre la table », « Bravo à Léo ». */
  label: string;
  /** Montant déjà porté par la grosse tuile : il n'est pas répété ici. */
  except?: number;
  disabled: boolean;
  onPick: (points: number) => void;
}

/** Rangée de montants « +1 +2 +3 +5 », sans étape de confirmation (l'appui s'annule depuis le message). */
export function BonusPoints({ label, except, disabled, onPick }: BonusPointsProps) {
  return (
    <div className="p-bonus" role="group" aria-label={`Points pour ${label}`}>
      {BONUS_POINTS.filter((n) => n !== except).map((n) => (
        <button key={n} className="p-bonus-btn" disabled={disabled} aria-label={`${label} : +${plural(n, "point")}`} onClick={() => onPick(n)}>+{n}</button>
      ))}
    </div>
  );
}
