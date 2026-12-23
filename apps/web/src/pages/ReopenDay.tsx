import { useState } from "react";
import { api } from "../data/api";
import type { Child } from "../data/types";
import type { ParentCtx } from "./ParentApp";

/** « Journée rouverte », avec les enfants qui ont déjà dépensé leurs points et dont la journée reste validée. */
export function reopenedText(r: { reopened: string[]; spent: string[] }, children: Pick<Child, "id" | "name">[]): string {
  const names = r.spent.map((id) => children.find((c) => c.id === id)?.name ?? "?").join(", ");
  const kept = names && `Points déjà dépensés, journée gardée : ${names}`;
  if (r.reopened.length === 0) return kept || "Aucune journée à rouvrir";
  return kept ? `Journée rouverte. ${kept}` : "Journée rouverte";
}

/** Une fois la journée validée : annuler cette validation pour corriger un oubli, puis valider de nouveau. */
export function ReopenDay({ ctx }: { ctx: ParentCtx }) {
  const [busy, setBusy] = useState(false);
  const reopen = async () => {
    if (!window.confirm("Rouvrir la journée ? Les points versés sont repris dans les cagnottes, et tu pourras la valider de nouveau.")) return;
    setBusy(true);
    try {
      const r = await api.reopenDay();
      await ctx.reload();
      ctx.toast(reopenedText(r, ctx.data.children));
    } catch (e) {
      ctx.fail(e);
    } finally {
      setBusy(false);
    }
  };
  return <button className="btn ghost p-validate" disabled={busy} onClick={() => void reopen()}>Rouvrir la journée</button>;
}
