import { useState } from "react";
import { MAX_POT_TARGET, MIN_POT_TARGET } from "@objectif-enfant/core";
import { api } from "../data/api";
import type { Family, Pot } from "../data/types";
import { artValue } from "../ui/art";
import { Art, Bar, celebrate, Coin, IconPicker, Modal } from "../ui/components";
import { plural, pointsValue, potStatus, rhythmWords, teamText } from "../ui/format";
import type { ParentCtx } from "./ParentApp";

export const DEFAULT_POT_ART = artValue("mascot-cheer");
/** Bonus d'équipe proposés, en points par période réussie par tous (0 = pas de bonus). */
export const TEAM_BONUSES = [0, 1, 2, 5];

/** L'objectif saisi, s'il est un nombre entier de points acceptable ; sinon null. */
export function readTarget(text: string): number | null {
  const n = Number(text.trim());
  return text.trim() !== "" && Number.isInteger(n) && n >= MIN_POT_TARGET && n <= MAX_POT_TARGET ? n : null;
}

/** Le projet de famille dans la boutique des parents : à créer, à suivre, à fêter une fois atteint. */
export function PotCard({ ctx }: { ctx: ParentCtx }) {
  const [creating, setCreating] = useState(false);
  const { pot, family } = ctx.data;
  if (!pot) {
    return (
      <section className="card c-head c-pot" aria-label="Projet de famille">
        <Art value={DEFAULT_POT_ART} size={60} />
        <div className="c-head-text">
          <h2>Projet de famille</h2>
          <div className="muted small">Une sortie, une soirée pizza… Les enfants remplissent une cagnotte commune, ensemble, pour une récompense à partager.</div>
        </div>
        <button className="btn" onClick={() => setCreating(true)}>Créer un projet de famille</button>
        {creating && <PotModal ctx={ctx} onClose={() => setCreating(false)} />}
      </section>
    );
  }
  return (
    <section className="card stack c-pot" aria-label="Projet de famille">
      <div className="c-head">
        <Art value={pot.emoji} size={60} />
        <div className="c-head-text">
          <span className="muted small">Projet de famille</span>
          <h2>{pot.title}</h2>
        </div>
        <Coin value={`${pot.saved} / ${pot.target} pts`} />
      </div>
      <Bar value={pot.saved} max={pot.target} />
      <div className="muted small">{potStatus(pot)} · {pot.target} pts ≈ {pointsValue(pot.target, family)}</div>
      <PotShares pot={pot} family={family} />
      <PotActions ctx={ctx} pot={pot} />
    </section>
  );
}

function PotShares({ pot, family }: { pot: Pot; family: Family }) {
  return (
    <ul className="c-pot-shares">
      {pot.shares.map((s) => <li key={s.childId} className="pill">{s.name} : {plural(s.points, "pt")}</li>)}
      {pot.teamPoints > 0 && <li className="pill green">En équipe : {plural(pot.teamPoints, "pt")}</li>}
      {pot.teamBonus > 0 && pot.status === "active" && <li className="pill gold">Bonus d'équipe : {teamText(pot.teamBonus, rhythmWords(family).period)}</li>}
    </ul>
  );
}

function PotActions({ ctx, pot }: { ctx: ParentCtx; pot: Pot }) {
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try {
      const text = await work();
      await ctx.reload();
      ctx.toast(text);
    } catch (e) {
      ctx.fail(e);
    } finally {
      setBusy(false);
    }
  };
  const finish = () => run(async () => {
    await api.finishPot(pot.id);
    celebrate();
    return `${pot.title} : c'est fêté ! Place au prochain projet.`;
  });
  const cancel = () => {
    if (!window.confirm("Annuler ce projet ? Les enfants récupèrent les points qu'ils ont versés.")) return;
    void run(async () => {
      const { refunded } = await api.cancelPot(pot.id);
      const back = refunded.reduce((sum, r) => sum + r.points, 0);
      return back > 0 ? `Projet annulé : ${plural(back, "point")} rendus aux enfants` : "Projet annulé";
    });
  };
  if (pot.status === "reached") return <button className="btn mint" disabled={busy} onClick={() => void finish()}>C'est fait, on l'a fêté !</button>;
  return <button className="btn ghost small c-pot-cancel" disabled={busy} onClick={cancel}>Annuler le projet</button>;
}

function PotModal({ ctx, onClose }: { ctx: ParentCtx; onClose: () => void }) {
  const { family } = ctx.data;
  const [form, setForm] = useState({ title: "", emoji: DEFAULT_POT_ART, target: "100", teamBonus: 0 });
  const patch = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));
  const target = readTarget(form.target);
  const period = rhythmWords(family).period;
  const save = async () => {
    if (target === null) return;
    try {
      await api.createPot({ title: form.title.trim(), emoji: form.emoji, targetPoints: target, teamBonus: form.teamBonus });
      await ctx.reload();
      ctx.toast("Projet de famille lancé : les enfants le voient sur leur tablette");
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title="Nouveau projet de famille" onClose={onClose}>
      <label className="field">Nom<input className="input" value={form.title} maxLength={60} onChange={(e) => patch({ title: e.target.value })} placeholder="Ex. Sortie au parc d'attractions" autoFocus /></label>
      <label className="field">Objectif en points
        <span className="hint">{target === null ? `entre ${MIN_POT_TARGET} et ${MAX_POT_TARGET} points` : `≈ ${pointsValue(target, family)}, à réunir tous ensemble`}</span>
        <input className="input" inputMode="numeric" value={form.target} onChange={(e) => patch({ target: e.target.value })} />
      </label>
      <label className="field">Bonus d'équipe
        <span className="hint">{form.teamBonus > 0 ? `la cagnotte gagne ${teamText(form.teamBonus, period)} (au moins 80 % des points gardés)` : "facultatif : la cagnotte monte toute seule quand tout le monde réussit"}</span>
        <select className="input" value={form.teamBonus} onChange={(e) => patch({ teamBonus: Number(e.target.value) })}>
          {TEAM_BONUSES.map((b) => <option key={b} value={b}>{b === 0 ? "Pas de bonus d'équipe" : `+${plural(b, "point")} par ${period} réussie par tous`}</option>)}
        </select>
      </label>
      <div className="field">Illustration<IconPicker kind="reward" value={form.emoji} onChange={(emoji) => patch({ emoji })} /></div>
      <button className="btn" disabled={!form.title.trim() || target === null} onClick={() => void save()}>Lancer le projet</button>
    </Modal>
  );
}
