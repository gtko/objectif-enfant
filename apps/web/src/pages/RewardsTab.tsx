import { useState } from "react";
import { suggestCost, weeksToAfford } from "@objectif-enfant/core";
import { api, assetUrl } from "../data/api";
import type { Reward } from "../data/types";
import { EmojiPicker, Modal } from "../ui/components";
import { money, plural, pointsValue } from "../ui/format";
import type { ParentCtx } from "./ParentApp";

export function RewardsTab({ ctx }: { ctx: ParentCtx }) {
  const [editing, setEditing] = useState<Partial<Reward> | null>(null);
  const { rewards, family } = ctx.data;
  return (
    <div className="stack">
      <div className="card row spread wrap">
        <div>
          <h2>La boutique 🎁</h2>
          <div className="muted small">1 point = {money(family.centsPerPoint, family)} · une semaine parfaite = {family.weeklyPoints} pts ≈ {pointsValue(family.weeklyPoints, family)}</div>
        </div>
        <button className="btn" onClick={() => setEditing({ emoji: "🎁", costPoints: 50 })}>＋ Récompense</button>
      </div>
      <div className="grid tight">
        {rewards.map((r) => (
          <div key={r.id} className="card clickable shop-item" style={{ opacity: r.active ? 1 : 0.5 }} onClick={() => setEditing(r)}>
            {r.imageUrl ? <img src={assetUrl(r.imageUrl) ?? ""} alt="" /> : <span className="emoji">{r.emoji}</span>}
            <h3>{r.title}</h3>
            {r.description && <div className="muted small">{r.description}</div>}
            <span className="coin">{r.costPoints} pts</span>
            <div className="muted small">
              {r.realCents !== null ? `Vaut ${money(r.realCents, family)} · ` : ""}
              {plural(weeksToAfford(r.costPoints, 0, family.weeklyPoints), "semaine")} parfaite{weeksToAfford(r.costPoints, 0, family.weeklyPoints) > 1 ? "s" : ""}
            </div>
          </div>
        ))}
      </div>
      {editing && <RewardModal ctx={ctx} value={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RewardModal({ ctx, value, onClose }: { ctx: ParentCtx; value: Partial<Reward>; onClose: () => void }) {
  const { family } = ctx.data;
  const [title, setTitle] = useState(value.title ?? "");
  const [description, setDescription] = useState(value.description ?? "");
  const [emoji, setEmoji] = useState(value.emoji ?? "🎁");
  const [cost, setCost] = useState(value.costPoints ?? 50);
  const [euros, setEuros] = useState(value.realCents != null ? (value.realCents / 100).toFixed(2) : "");
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(value.imageUrl ?? null);
  const [active, setActive] = useState(value.active ?? true);
  const realCents = euros.trim() ? Math.round(Number(euros.replace(",", ".")) * 100) : null;
  const suggested = realCents !== null && !Number.isNaN(realCents) ? suggestCost(realCents, family.centsPerPoint) : null;

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await api.upload(file);
      setImageKey(res.key);
      setPreview(res.url);
    } catch (e) {
      ctx.fail(e);
    }
  };
  const save = async () => {
    const body: Partial<Reward> = { title, description, emoji, costPoints: cost, realCents, active, ...(imageKey ? { imageKey } : {}) };
    try {
      if (value.id) await api.updateReward(value.id, body);
      else await api.addReward(body);
      await ctx.reload();
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  const remove = async () => {
    if (!value.id || !window.confirm("Supprimer cette récompense ?")) return;
    await api.removeReward(value.id).catch(ctx.fail);
    await ctx.reload();
    onClose();
  };
  return (
    <Modal title={value.id ? "Modifier la récompense" : "Nouvelle récompense"} onClose={onClose}>
      <label className="field">Nom<input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. 800 Robux" autoFocus /></label>
      <label className="field">Description<input className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="field">Valeur réelle en € <span className="hint">facultatif : sert à montrer aux enfants ce que valent leurs points</span>
        <input className="input" inputMode="decimal" value={euros} onChange={(e) => setEuros(e.target.value)} placeholder="9,99" />
      </label>
      {suggested !== null && (
        <div className="pill gold" style={{ padding: 10 }}>
          Coût conseillé : {suggested} pts ({plural(weeksToAfford(suggested, 0, family.weeklyPoints), "semaine")} parfaite)
          <button className="btn small sun" style={{ marginLeft: 8 }} onClick={() => setCost(suggested)}>Utiliser</button>
        </div>
      )}
      <label className="field">Coût en points<input className="input" type="number" min={1} value={cost} onChange={(e) => setCost(Math.max(1, Number(e.target.value)))} /></label>
      <div className="field">Emoji<EmojiPicker value={emoji} onChange={setEmoji} /></div>
      <label className="field">Image <span className="hint">facultatif</span>
        <input className="input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => void upload(e.target.files?.[0])} />
      </label>
      {preview && <img src={assetUrl(preview) ?? ""} alt="" style={{ width: 90, borderRadius: 16 }} />}
      {value.id && <label className="row"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Visible dans la boutique</label>}
      <button className="btn" disabled={!title.trim()} onClick={save}>Enregistrer</button>
      {value.id && <button className="btn tomato small" onClick={() => void remove()}>Supprimer</button>}
    </Modal>
  );
}
