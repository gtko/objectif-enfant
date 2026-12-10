import type { PointEvent } from "../data/types";
import { Art, EmptyState } from "../ui/components";
import { relativeTime } from "../ui/format";
import { deltaLabel, deltaTone } from "../ui/positive";

const KIND_LABEL: Record<PointEvent["kind"], string> = {
  penalty: "Oups",
  bonus: "Bravo",
  settlement: "Bilan",
  purchase: "Achat",
  refund: "Remboursement",
  adjust: "Cagnotte",
};

interface TimelineProps { events: PointEvent[]; onUndo?: (e: PointEvent) => void; openWeekId: string | null; jokers: number }

export function Timeline({ events, onUndo, openWeekId, jokers }: TimelineProps) {
  if (events.length === 0) {
    return <div className="p-tl-empty"><EmptyState pose="sleep" title="Rien pour l'instant" text="Aucun point perdu pour l'instant." /></div>;
  }
  return (
    <div className="timeline p-tl">
      {events.map((e) => <TimelineRow key={e.id} event={e} jokers={jokers} onUndo={undoable(e, openWeekId) ? onUndo : undefined} />)}
    </div>
  );
}

/** Seuls les appuis (règle ou bonne action) de la période en cours peuvent être annulés. */
function undoable(e: PointEvent, openWeekId: string | null): boolean {
  return !e.undone && (e.kind === "penalty" || e.kind === "bonus") && e.weekId === openWeekId;
}

function TimelineRow({ event: e, jokers, onUndo }: { event: PointEvent; jokers: number; onUndo: ((e: PointEvent) => void) | undefined }) {
  return (
    <div className={`tl-item ${e.undone ? "undone" : ""}`}>
      <span className="e"><Art value={e.emoji} size={36} /></span>
      <div className="t">
        <div>{e.label}</div>
        <div className="muted small">{KIND_LABEL[e.kind]} · {relativeTime(e.createdAt)}{e.note ? ` · ${e.note}` : ""}</div>
      </div>
      <span className={`d ${deltaTone(e)}`}>{deltaLabel(e, jokers)}</span>
      {onUndo && <button className="btn ghost small p-undo" aria-label={`Annuler : ${e.label}`} onClick={() => onUndo(e)}>Annuler</button>}
    </div>
  );
}
