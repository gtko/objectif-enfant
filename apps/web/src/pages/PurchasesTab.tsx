import { api } from "../data/api";
import { Avatar } from "../ui/components";
import { relativeTime } from "../ui/format";
import type { ParentCtx } from "./ParentApp";

export function PurchasesTab({ ctx }: { ctx: ParentCtx }) {
  const { pending, children } = ctx.data;
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      await ctx.reload();
      ctx.toast(msg);
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <div className="stack">
      <h2>Achats à remettre 🛍️</h2>
      {pending.length === 0 && <div className="card muted">Aucun achat en attente. Les enfants économisent 🐷</div>}
      {pending.map((r) => {
        const child = children.find((c) => c.id === r.childId);
        return (
          <div key={r.id} className="card row wrap">
            {child && <Avatar child={child} size={48} />}
            <div style={{ flex: 1, minWidth: 160 }}>
              <h3>{r.emoji} {r.title}</h3>
              <div className="muted small">{child?.name ?? "?"} · {r.costPoints} pts · {relativeTime(r.createdAt)}</div>
            </div>
            <button className="btn mint small" onClick={() => void act(() => api.deliver(r.id), "Remis ✅")}>C'est donné ✅</button>
            <button className="btn ghost small" onClick={() => void act(() => api.cancelRedemption(r.id), "Annulé et remboursé ↩️")}>Annuler</button>
          </div>
        );
      })}
    </div>
  );
}
