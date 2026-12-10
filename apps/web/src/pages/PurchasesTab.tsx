import { api } from "../data/api";
import type { Child, Redemption } from "../data/types";
import { artValue } from "../ui/art";
import { Art, Avatar, Coin, EmptyState } from "../ui/components";
import { relativeTime } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import "./config.css";

const STATUS: Record<Redemption["status"], { text: string; cls: string }> = {
  pending: { text: "À remettre", cls: "gold" },
  delivered: { text: "Remis", cls: "green" },
  cancelled: { text: "Annulé", cls: "red" },
};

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
      <section className="card c-head c-banner">
        <Art value={artValue("nav-purchases")} size={60} />
        <div className="c-head-text">
          <h2>Achats à remettre</h2>
          <div className="muted small">Ce que les enfants ont acheté avec leurs points. Une fois donné, marque-le comme remis.</div>
        </div>
      </section>
      {pending.length === 0 ? (
        <div className="card"><EmptyState pose="gift" title="Aucun achat en attente" text="Les enfants économisent." /></div>
      ) : (
        <ul className="c-list c-purchases">
          {pending.map((r) => (
            <PurchaseRow key={r.id} purchase={r} child={children.find((c) => c.id === r.childId)}
              onDeliver={() => void act(() => api.deliver(r.id), "Remis")}
              onCancel={() => void act(() => api.cancelRedemption(r.id), "Annulé et remboursé")} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PurchaseRow({ purchase: r, child, onDeliver, onCancel }: {
  purchase: Redemption; child: Child | undefined; onDeliver: () => void; onCancel: () => void;
}) {
  const status = STATUS[r.status];
  return (
    <li className="card c-purchase">
      <Art value={r.emoji} size={64} />
      <div className="c-purchase-body">
        <h3>{r.title}</h3>
        <div className="c-purchase-meta">
          {child && <Avatar child={child} size={28} />}
          <span>{child?.name ?? "?"}</span>
          <Coin value={`${r.costPoints} pts`} />
          <span className="muted small">{relativeTime(r.createdAt)}</span>
        </div>
      </div>
      <span className={`pill ${status.cls}`}>{status.text}</span>
      <div className="c-actions">
        <button className="btn mint small" onClick={onDeliver}>C'est donné</button>
        <button className="btn ghost small" onClick={onCancel}>Annuler</button>
      </div>
    </li>
  );
}
