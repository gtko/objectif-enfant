import { useState } from "react";
import { api } from "../data/api";
import type { Child } from "../data/types";
import { artValue } from "../ui/art";
import { Art, celebrate, Modal } from "../ui/components";
import { plural, rhythmWords } from "../ui/format";
import type { ParentCtx } from "./ParentApp";

/** Montants proposés : un coup de cœur reste un petit geste. */
export const SURPRISE_POINTS = [1, 2, 3, 5, 10] as const;

/** « Coup de cœur : +2 points dans la cagnotte de Léo ». */
export const surpriseText = (name: string, points: number): string => `Coup de cœur : +${plural(points, "point")} dans la cagnotte de ${name}`;

export function SurpriseButton({ child, onOpen }: { child: Child; onOpen: () => void }) {
  return (
    <button className="btn gold p-heart" onClick={onOpen} aria-label={`Coup de cœur pour ${child.name}`}>
      <Art value={artValue("bh-heart")} size={32} />Coup de cœur
    </button>
  );
}

interface SurpriseModalProps { ctx: ParentCtx; child: Child; onClose: () => void; onDone: () => Promise<void> }

/** Points surprise pour une belle initiative : hors barème, ils vont droit dans la cagnotte. */
export function SurpriseModal({ ctx, child, onClose, onDone }: SurpriseModalProps) {
  const [points, setPoints] = useState<number>(2);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const { period } = rhythmWords(ctx.data.family);
  const give = async () => {
    setBusy(true);
    try {
      await api.surprise(child.id, points, label.trim() || undefined);
      await Promise.all([ctx.reload(), onDone()]);
      celebrate();
      ctx.toast(surpriseText(child.name, points));
      onClose();
    } catch (e) {
      ctx.fail(e);
      setBusy(false);
    }
  };
  return (
    <Modal title={`Coup de cœur pour ${child.name}`} onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>
        Une belle initiative que tu n'attendais pas ? Offre-lui des points surprise : ils vont tout de suite dans sa cagnotte,
        en plus des points de la {period}.
      </p>
      <div className="row p-amounts" role="group" aria-label="Nombre de points">
        {SURPRISE_POINTS.map((n) => (
          <button key={n} className={`btn small ${points === n ? "gold" : "ghost"}`} aria-pressed={points === n} onClick={() => setPoints(n)}>+{n}</button>
        ))}
      </div>
      <label className="field">Pour quoi ? <span className="hint">il le verra sur sa tablette</span>
        <input className="input" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. a aidé sa sœur sans qu'on lui demande" autoFocus />
      </label>
      <button className="btn" disabled={busy} onClick={() => void give()}>Offrir {plural(points, "point")}</button>
    </Modal>
  );
}
