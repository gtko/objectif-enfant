import { useState } from "react";
import { api } from "../data/api";
import type { Child } from "../data/types";
import { capitalize, rhythmWords } from "../ui/format";
import { methodWords } from "../ui/positive";
import type { ParentCtx } from "./ParentApp";

/** Vrai si la période en cours de l'enfant est en pause : aucun point à gagner tant qu'un parent ne la débloque pas. */
export const isPaused = (child: Pick<Child, "week">): boolean => child.week?.paused === true;

interface PresenceProps { ctx: ParentCtx; child: Child; onDone?: () => Promise<unknown> }

/**
 * Enfant qui n'est pas là tous les jours (garde alternée) : sa journée (ou sa semaine) commence en pause.
 * En pause, un bouton la débloque ; débloquée, un petit bouton permet de la remettre en pause.
 * Rien ne s'affiche pour un enfant présent tous les jours.
 */
export function PresenceToggle({ ctx, child, onDone }: PresenceProps) {
  const [busy, setBusy] = useState(false);
  const { period } = rhythmWords(ctx.data.family);
  const paused = isPaused(child);
  if (!child.week || (!child.onDemand && !paused)) return null;
  const set = async (present: boolean) => {
    setBusy(true);
    try {
      await api.setPresence(child.id, present);
      await Promise.all([ctx.reload(), onDone?.()]);
      ctx.toast(present
        ? `${capitalize(period)} débloquée : ${child.name} ${methodWords(ctx.data.family).unlocked}`
        : `${capitalize(period)} de ${child.name} remise en pause`);
    } catch (e) {
      ctx.fail(e);
    } finally {
      setBusy(false);
    }
  };
  if (!paused) {
    return (
      <button className="btn ghost small p-pause" disabled={busy} onClick={(e) => { e.stopPropagation(); void set(false); }}>
        Remettre la {period} en pause
      </button>
    );
  }
  return (
    <div className="p-paused" onClick={(e) => e.stopPropagation()}>
      <span className="pill gold">En pause</span>
      <span className="muted small">Pas de points à gagner tant que la {period} de {child.name} n'est pas débloquée.</span>
      <button className="btn sun" disabled={busy} onClick={() => void set(true)}>Débloquer la {period}</button>
    </div>
  );
}
