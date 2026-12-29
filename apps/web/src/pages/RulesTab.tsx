import { useState } from "react";
import { api } from "../data/api";
import type { Behavior } from "../data/types";
import { artLabel, artValue } from "../ui/art";
import { Art, EmptyState, IconPicker, Modal } from "../ui/components";
import { missionsAdvice, ruleHints } from "../ui/positive";
import type { ParentCtx } from "./ParentApp";
import "./config.css";

/** Illustration proposée par défaut à la création. */
export const DEFAULT_BEHAVIOR_ART: Record<Behavior["kind"], string> = { rule: artValue("bh-shout"), bonus: artValue("bh-star") };

const SECTIONS: Record<Behavior["kind"], { icon: string; title: string; add: string; empty: string }> = {
  rule: { icon: "nav-rules", title: "Les règles de la maison", add: "Nouvelle règle", empty: "Aucune règle pour l'instant" },
  bonus: { icon: "bh-star", title: "Les bonnes actions", add: "Nouvelle bonne action", empty: "Aucune bonne action pour l'instant" },
};

export function RulesTab({ ctx }: { ctx: ParentCtx }) {
  const [editing, setEditing] = useState<Partial<Behavior> | null>(null);
  const { behaviors } = ctx.data;
  const { family } = ctx.data;
  const hints = ruleHints(family);
  const advice = missionsAdvice(behaviors, family);
  // méthode positive : une règle oubliée coûte un joker (ou est seulement notée), jamais de points
  const cost = family.positive ? (family.jokers > 0 ? "−1 joker" : "noté") : undefined;
  const create = (kind: Behavior["kind"]) => setEditing({ kind, emoji: DEFAULT_BEHAVIOR_ART[kind], points: 1, title: "" });
  return (
    <div className="stack c-rules">
      {advice && <p className="pill gold c-advice" role="note">{advice}</p>}
      <BehaviorSection kind="rule" hint={hints.rule} cost={cost}
        items={behaviors.filter((b) => b.kind === "rule")} onAdd={create} onEdit={setEditing} />
      <BehaviorSection kind="bonus" hint={hints.bonus}
        items={behaviors.filter((b) => b.kind === "bonus")} onAdd={create} onEdit={setEditing} />
      {editing && <BehaviorModal ctx={ctx} value={editing} positive={family.positive} onClose={() => setEditing(null)} />}
    </div>
  );
}

function BehaviorSection({ kind, hint, cost, items, onAdd, onEdit }: {
  kind: Behavior["kind"]; hint: string; cost?: string | undefined; items: Behavior[]; onAdd: (k: Behavior["kind"]) => void; onEdit: (b: Behavior) => void;
}) {
  const s = SECTIONS[kind];
  return (
    <section className="card stack c-section">
      <div className="c-head">
        <Art value={artValue(s.icon)} size={52} />
        <div className="c-head-text">
          <h2>{s.title}</h2>
          <div className="muted small">{hint}</div>
        </div>
        <button className="btn small" onClick={() => onAdd(kind)}>{s.add}</button>
      </div>
      {items.length === 0 ? (
        <EmptyState pose="think" title={s.empty} text="Ajoutes-en une pour que les enfants sachent à quoi s'en tenir." />
      ) : (
        <ul className="c-list">
          {items.map((b) => <BehaviorRow key={b.id} behavior={b} cost={cost} onEdit={onEdit} />)}
        </ul>
      )}
    </section>
  );
}

function BehaviorRow({ behavior: b, cost, onEdit }: { behavior: Behavior; cost: string | undefined; onEdit: (b: Behavior) => void }) {
  const rule = b.kind === "rule";
  return (
    <li className={`c-item${b.active ? "" : " off"}`}>
      <Art value={b.emoji} size={44} />
      <span className="c-item-title">
        {b.title}
        {!b.active && <span className="pill">En pause</span>}
      </span>
      <span className={`pill ${rule ? "red" : "green"}`}>{cost ?? `${rule ? "−" : "+"}${b.points} pt${b.points > 1 ? "s" : ""}`}</span>
      <button className="btn ghost small" onClick={() => onEdit(b)} aria-label={`Modifier ${b.title}`}>Modifier</button>
    </li>
  );
}

function BehaviorModal({ ctx, value, positive, onClose }: { ctx: ParentCtx; value: Partial<Behavior>; positive: boolean; onClose: () => void }) {
  const kind = value.kind ?? "rule";
  const [title, setTitle] = useState(value.title ?? "");
  const [emoji, setEmoji] = useState(value.emoji ?? DEFAULT_BEHAVIOR_ART[kind]);
  const [points, setPoints] = useState(value.points ?? 1);
  const [active, setActive] = useState(value.active ?? true);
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
      <div className="c-preview">
        <Art value={emoji} size={64} label={artLabel(emoji)} />
        <span className="c-item-title">{title || "Nouvel intitulé"}</span>
      </div>
      <label className="field">Intitulé<input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder={kind === "rule" ? "Ex. Ne pas débarrasser son assiette" : "Ex. Mettre la table"} /></label>
      <label className="field">Points {kind === "rule" ? "retirés" : "ajoutés"}{" "}{kind === "rule" && positive && <span className="hint">en méthode positive, cette règle coûte un joker et ne retire aucun point</span>}<input className="input" type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Math.max(1, Number(e.target.value)))} /></label>
      <div className="field">Illustration<IconPicker kind="behavior" value={emoji} onChange={setEmoji} /></div>
      {value.id && (
        <label className="row"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
      )}
      <button className="btn" disabled={!title.trim()} onClick={save}>Enregistrer</button>
      {value.id && <button className="btn tomato small" onClick={() => void remove()}>Supprimer</button>}
    </Modal>
  );
}
