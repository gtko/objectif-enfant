import { useState } from "react";
import { suggestCost } from "@objectif-enfant/core";
import { api, assetUrl } from "../data/api";
import type { Family, Reward } from "../data/types";
import { artValue } from "../ui/art";
import { Art, Coin, EmptyState, IconPicker, Modal } from "../ui/components";
import { afford, capitalize, limitLabel, money, pointsValue, priceOf, rhythmWords, shopAdvice, waitText } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import { PotCard } from "./Pot";
import "./config.css";

export const DEFAULT_REWARD_ART = artValue("rw-gift");

/** « 4 semaines parfaites » ou « 5 jours parfaits » pour gagner `cost` points en partant de zéro. */
const perfectWeeks = (cost: number, f: Family) => waitText(afford(cost, 0, f));

/** Parts qu'un parent peut offrir sur une récompense, en pourcentage (0 = pas de coup de pouce). */
export const BOOSTS = [0, 25, 50, 75];

/** Limites d'achat proposées, en jours entre deux achats du même enfant (0 = sans limite). */
export const LIMITS = [0, 1, 7, 14, 30];

/** « 9,99 » ou « 9.99 » → centimes ; vide → null ; illisible → NaN. */
export function eurosToCents(euros: string): number | null {
  return euros.trim() ? Math.round(Number(euros.replace(",", ".")) * 100) : null;
}

export function RewardsTab({ ctx }: { ctx: ParentCtx }) {
  const [editing, setEditing] = useState<Partial<Reward> | null>(null);
  const { rewards, family } = ctx.data;
  const create = () => setEditing({ emoji: DEFAULT_REWARD_ART, costPoints: 50, boostPercent: 0, cooldownDays: 0 });
  const advice = shopAdvice(rewards, family);
  return (
    <div className="stack">
      <section className="card c-head c-banner">
        <Art value={artValue("nav-shop")} size={60} />
        <div className="c-head-text">
          <h2>La boutique</h2>
          <div className="muted small">
            1 point = {money(family.centsPerPoint, family)} · une {rhythmWords(family).period} parfaite = {family.periodPoints} pts ≈ {pointsValue(family.periodPoints, family)}
          </div>
        </div>
        <button className="btn" onClick={create}>Nouvelle récompense</button>
      </section>
      {advice && <p className="pill gold c-advice" role="note"><Art value={artValue("mascot-think")} size={32} />{advice}</p>}
      <PotCard ctx={ctx} />
      {rewards.length === 0 ? (
        <div className="card">
          <EmptyState pose="gift" title="La boutique est vide"
            text="Ajoute ce qui motive tes enfants : une sortie, un film, des crédits de jeu…"
            action={{ label: "Créer une récompense", onClick: create }} />
        </div>
      ) : (
        <div className="c-rewards">
          {rewards.map((r) => <RewardTile key={r.id} reward={r} family={family} onEdit={setEditing} />)}
        </div>
      )}
      {editing && <RewardModal ctx={ctx} value={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RewardPic({ imageUrl, emoji, size }: { imageUrl: string | null; emoji: string; size: number }) {
  const url = assetUrl(imageUrl);
  if (url) return <img className="c-photo" src={url} alt="" width={size} height={size} />;
  return <Art value={emoji} size={size} />;
}

function RewardTile({ reward: r, family, onEdit }: { reward: Reward; family: Family; onEdit: (r: Reward) => void }) {
  const price = priceOf(r);
  return (
    <button type="button" className={`card c-reward${r.active ? "" : " off"}`} onClick={() => onEdit(r)}>
      {!r.active && <span className="pill c-flag">Masquée</span>}
      <span className="c-pic"><RewardPic imageUrl={r.imageUrl} emoji={r.emoji} size={92} /></span>
      <span className="c-reward-title">{r.title}</span>
      {r.description && <span className="muted small">{r.description}</span>}
      <span className="c-price">
        <Coin value={`${price} pts`} />
        {r.boostPercent > 0 && <s className="c-old" aria-label={`au lieu de ${r.costPoints} points`}>{r.costPoints} pts</s>}
        <span className="c-euros">≈ {pointsValue(price, family)}</span>
      </span>
      {r.boostPercent > 0 && <span className="pill green">Coup de pouce −{r.boostPercent} %</span>}
      {r.cooldownDays > 0 && <span className="pill c-limit">{limitLabel(r.cooldownDays)}</span>}
      <span className="muted small">
        {r.realCents !== null ? `Vaut ${money(r.realCents, family)} · ` : ""}{perfectWeeks(price, family)}
      </span>
    </button>
  );
}

type RewardForm = { title: string; description: string; emoji: string; cost: number; boost: number; limit: number; euros: string; active: boolean };

function initialForm(value: Partial<Reward>): RewardForm {
  return {
    title: value.title ?? "",
    description: value.description ?? "",
    emoji: value.emoji ?? DEFAULT_REWARD_ART,
    cost: value.costPoints ?? 50,
    boost: value.boostPercent ?? 0,
    limit: value.cooldownDays ?? 0,
    euros: value.realCents != null ? (value.realCents / 100).toFixed(2) : "",
    active: value.active ?? true,
  };
}

function RewardModal({ ctx, value, onClose }: { ctx: ParentCtx; value: Partial<Reward>; onClose: () => void }) {
  const { family } = ctx.data;
  const [form, setForm] = useState<RewardForm>(() => initialForm(value));
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(value.imageUrl ?? null);
  const patch = (p: Partial<RewardForm>) => setForm((f) => ({ ...f, ...p }));
  const realCents = eurosToCents(form.euros);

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
    const { title, description, emoji, cost, boost, limit, active } = form;
    const body: Partial<Reward> = { title, description, emoji, costPoints: cost, boostPercent: boost, cooldownDays: limit, realCents, active, ...(imageKey ? { imageKey } : {}) };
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
      <div className="c-preview">
        <RewardPic imageUrl={preview} emoji={form.emoji} size={72} />
        <span className="c-item-title">{form.title || "Nouvelle récompense"}</span>
        <Coin value={`${priceOf({ costPoints: form.cost, boostPercent: form.boost })} pts`} />
      </div>
      <RewardFields form={form} patch={patch} family={family} realCents={realCents} />
      <label className="field">Image <span className="hint">facultatif : remplace l'illustration</span>
        <input className="input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => void upload(e.target.files?.[0])} />
      </label>
      {value.id && <label className="row"><input type="checkbox" checked={form.active} onChange={(e) => patch({ active: e.target.checked })} /> Visible dans la boutique</label>}
      <button className="btn" disabled={!form.title.trim()} onClick={save}>Enregistrer</button>
      {value.id && <button className="btn tomato small" onClick={() => void remove()}>Supprimer</button>}
    </Modal>
  );
}

function RewardFields({ form, patch, family, realCents }: {
  form: RewardForm; patch: (p: Partial<RewardForm>) => void; family: Family; realCents: number | null;
}) {
  const suggested = realCents !== null && !Number.isNaN(realCents) ? suggestCost(realCents, family.centsPerPoint) : null;
  return (
    <>
      <label className="field">Nom<input className="input" value={form.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Ex. 800 Robux" autoFocus /></label>
      <label className="field">Description<input className="input" value={form.description} onChange={(e) => patch({ description: e.target.value })} /></label>
      <label className="field">Valeur réelle en € <span className="hint">facultatif : sert à montrer aux enfants ce que valent leurs points</span>
        <input className="input" inputMode="decimal" value={form.euros} onChange={(e) => patch({ euros: e.target.value })} placeholder="9,99" />
      </label>
      {suggested !== null && (
        <div className="pill gold c-suggest">
          Coût conseillé : {suggested} pts ({perfectWeeks(suggested, family)})
          <button type="button" className="btn small sun" onClick={() => patch({ cost: suggested })}>Utiliser</button>
        </div>
      )}
      <label className="field">Coût en points <span className="hint">≈ {pointsValue(form.cost, family)}</span>
        <input className="input" type="number" min={1} value={form.cost} onChange={(e) => patch({ cost: Math.max(1, Number(e.target.value)) })} />
      </label>
      <BoostField form={form} patch={patch} family={family} />
      <LimitField form={form} patch={patch} />
      <div className="field">Illustration<IconPicker kind="reward" value={form.emoji} onChange={(emoji) => patch({ emoji })} /></div>
    </>
  );
}

/** Coup de pouce des parents : ils offrent une part d'un gros cadeau, l'enfant paie le reste avec ses points. */
function BoostField({ form, patch, family }: { form: RewardForm; patch: (p: Partial<RewardForm>) => void; family: Family }) {
  const boosts = BOOSTS.includes(form.boost) ? BOOSTS : [...BOOSTS, form.boost].sort((a, b) => a - b);
  const price = priceOf({ costPoints: form.cost, boostPercent: form.boost });
  return (
    <label className="field">Coup de pouce des parents
      <span className="hint">
        {form.boost > 0 ? `l'enfant paie ${price} pts au lieu de ${form.cost} (${perfectWeeks(price, family)})` : "facultatif : tu offres une partie d'un gros cadeau"}
      </span>
      <select className="input" value={form.boost} onChange={(e) => patch({ boost: Number(e.target.value) })}>
        {boosts.map((b) => <option key={b} value={b}>{b === 0 ? "Pas de coup de pouce" : `J'offre ${b} % du cadeau`}</option>)}
      </select>
    </label>
  );
}

/** Limite d'achat : un petit privilège reste un plaisir s'il ne se prend pas tous les jours. */
function LimitField({ form, patch }: { form: RewardForm; patch: (p: Partial<RewardForm>) => void }) {
  const limits = LIMITS.includes(form.limit) ? LIMITS : [...LIMITS, form.limit].sort((a, b) => a - b);
  return (
    <label className="field">Limite d'achat
      <span className="hint">{form.limit > 0 ? "chaque enfant peut la prendre " + limitLabel(form.limit) : "facultatif : pour qu'un privilège reste rare"}</span>
      <select className="input" value={form.limit} onChange={(e) => patch({ limit: Number(e.target.value) })}>
        {limits.map((d) => <option key={d} value={d}>{d === 0 ? "Sans limite" : capitalize(limitLabel(d))}</option>)}
      </select>
    </label>
  );
}
