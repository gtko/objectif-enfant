import type { PointEvent } from "../data/types";
import { relativeTime } from "../ui/format";

const KIND_LABEL: Record<PointEvent["kind"], string> = {
  penalty: "Oups",
  bonus: "Bravo",
  settlement: "Bilan",
  purchase: "Achat",
  refund: "Remboursement",
  adjust: "Cagnotte",
};

export function Timeline({ events, onUndo, openWeekId }: { events: PointEvent[]; onUndo?: (e: PointEvent) => void; openWeekId: string | null }) {
  if (events.length === 0) return <p className="muted" style={{ margin: 0 }}>Rien pour l'instant. Une semaine parfaite en vue ✨</p>;
  return (
    <div className="timeline">
      {events.map((e) => {
        const canUndo = onUndo && !e.undone && (e.kind === "penalty" || e.kind === "bonus") && e.weekId === openWeekId;
        return (
          <div key={e.id} className={`tl-item ${e.undone ? "undone" : ""}`}>
            <span className="e">{e.emoji}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{e.label}</div>
              <div className="muted small">{KIND_LABEL[e.kind]} · {relativeTime(e.createdAt)}{e.note ? ` · ${e.note}` : ""}</div>
            </div>
            <span className={`d ${e.delta >= 0 ? "plus" : "minus"}`}>{e.delta > 0 ? "+" : ""}{e.delta}</span>
            {canUndo && <button className="icon-btn" title="Annuler" onClick={() => onUndo(e)}>↩️</button>}
          </div>
        );
      })}
    </div>
  );
}
