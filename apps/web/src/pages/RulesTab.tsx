import { useState } from "react";
import { api } from "../data/api";
import type { Behavior } from "../data/types";
import { EmojiPicker, Modal } from "../ui/components";
import type { ParentCtx } from "./ParentApp";

export function RulesTab({ ctx }: { ctx: ParentCtx }) {
  const [editing, setEditing] = useState<Partial<Behavior> | null>(null);
  const { behaviors } = ctx.data;
  const section = (kind: Behavior["kind"], title: string, hint: string) => (
    <div className="card stack">
      <div className="row spread">
        <div>
          <h2>{title}</h2>
          <div className="muted small">{hint}</div>
        </div>
        <button className="btn small" onClick={() => setEditing({ kind, emoji: kind === "rule" ? "🙊" : "🌟", points: 1, title: "" })}>＋</button>
      </div>
      {behaviors.filter((b) => b.kind === kind).map((b) => (
        <div key={b.id} className="tl-item" style={{ opacity: b.active ? 1 : 0.5 }}>
          <span className="e">{b.emoji}</span>
          <div style={{ fontWeight: 600, flex: 1 }}>{b.title}</div>
          <span className={`pill ${kind === "rule" ? "red" : "green"}`}>{kind === "rule" ? "−" : "+"}{b.points}</span>
          <button className="icon-btn" onClick={() => setEditing(b)} aria-label="Modifier">✏️</button>
        </div>
      ))}
    </div>
  );
  return (
    <div className="stack">
      {section("rule", "Les règles de la maison 📜", "Un appui = des points en moins pour la semaine")}
      {section("bonus", "Les bonnes actions 🌟", `Rendent des points, sans dépasser ${ctx.data.family.weeklyPoints} par semaine`)}
      {editing && <BehaviorModal ctx={ctx} value={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function BehaviorModal({ ctx, value, onClose }: { ctx: ParentCtx; value: Partial<Behavior>; onClose: () => void }) {
  const [title, setTitle] = useState(value.title ?? "");
  const [emoji, setEmoji] = useState(value.emoji ?? "⭐");
  const [points, setPoints] = useState(value.points ?? 1);
  const [active, setActive] = useState(value.active ?? true);
  const kind = value.kind ?? "rule";
  const save = async () => {
    try {
      if (value.id) await api.updateBehavior(value.id, { title, emoji, points, active });
      else await api.addBehavior({ kind, title, emoji, points });
      await ctx.reload();
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  const remove = async () => {
    if (!value.id || !window.confirm("Supprimer définitivement ?")) return;
    await api.removeBehavior(value.id).catch(ctx.fail);
    await ctx.reload();
    onClose();
  };
  return (
    <Modal title={kind === "rule" ? "Règle" : "Bonne action"} onClose={onClose}>
      <label className="field">Intitulé<input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder={kind === "rule" ? "Ex. Ne pas débarrasser son assiette" : "Ex. Mettre la table"} /></label>
      <label className="field">Points {kind === "rule" ? "retirés" : "ajoutés"}<input className="input" type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Math.max(1, Number(e.target.value)))} /></label>
      <div className="field">Emoji<EmojiPicker value={emoji} onChange={setEmoji} /></div>
      {value.id && (
        <label className="row"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
      )}
      <button className="btn" disabled={!title.trim()} onClick={save}>Enregistrer</button>
      {value.id && <button className="btn tomato small" onClick={() => void remove()}>Supprimer</button>}
    </Modal>
  );
}
