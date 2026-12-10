import { useState, type ReactNode } from "react";
import { weeksToAfford } from "@objectif-enfant/core";
import { api } from "../data/api";
import { artValue } from "../ui/art";
import { Art } from "../ui/components";
import { DAYS, money, pointsValue } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import "./config.css";

/** En-tête de section illustré. */
function SectionHead({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="c-head">
      <Art value={artValue(icon)} size={48} />
      <div className="c-head-text">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function SettingsTab({ ctx, onLogout }: { ctx: ParentCtx; onLogout: () => void }) {
  const f = ctx.data.family;
  const [form, setForm] = useState({ name: f.name, weeklyPoints: f.weeklyPoints, centsPerPoint: f.centsPerPoint, settleDow: f.settleDow, settleHour: f.settleHour, timezone: f.timezone });
  const preview = { ...f, ...form };
  const save = async () => {
    try {
      await api.updateFamily(form);
      await ctx.reload();
      ctx.toast("Réglages enregistrés");
    } catch (e) {
      ctx.fail(e);
    }
  };
  const settle = async () => {
    if (!window.confirm("Faire le bilan maintenant ? Les points de la semaine vont dans les cagnottes et une nouvelle semaine commence.")) return;
    try {
      const r = await api.settleNow();
      await ctx.reload();
      ctx.toast(`Bilan fait pour ${r.settled} enfant(s)`);
    } catch (e) {
      ctx.fail(e);
    }
  };
  const num = (k: "weeklyPoints" | "centsPerPoint" | "settleDow" | "settleHour") => (e: { target: { value: string } }) => setForm({ ...form, [k]: Number(e.target.value) });
  return (
    <div className="stack c-settings">
      <section className="card stack c-section">
        <SectionHead icon="bh-clock" title="La semaine" />
        <label className="field">Nom de la famille<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field">Points donnés chaque semaine <span className="hint">c'est aussi le maximum gagnable par semaine</span>
          <input className="input" type="number" min={1} max={1000} value={form.weeklyPoints} onChange={num("weeklyPoints")} />
        </label>
        <div className="row wrap">
          <label className="field" style={{ flex: 1 }}>Jour du bilan
            <select className="input" value={form.settleDow} onChange={num("settleDow")}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          </label>
          <label className="field" style={{ flex: 1 }}>Heure
            <select className="input" value={form.settleHour} onChange={num("settleHour")}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h} h</option>)}</select>
          </label>
        </div>
        <label className="field">Fuseau horaire<input className="input" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} /></label>
        <p className="muted small">Les nouveaux réglages s'appliquent à partir de la prochaine semaine.</p>
      </section>

      <section className="card stack c-section">
        <SectionHead icon="coin" title="Valeur des points" />
        <label className="field">Valeur d'un point en centimes <span className="hint">5 centimes conseillé : 800 Robux (9,99 €) = 200 pts = 4 semaines parfaites</span>
          <input className="input" type="number" min={1} max={10000} value={form.centsPerPoint} onChange={num("centsPerPoint")} />
        </label>
        <table className="bareme">
          <tbody>
            <tr><th>1 point</th><td>{money(preview.centsPerPoint, preview)}</td></tr>
            <tr><th>Une semaine parfaite ({preview.weeklyPoints} pts)</th><td>{pointsValue(preview.weeklyPoints, preview)}</td></tr>
            <tr><th>Un mois parfait (≈ 4 semaines)</th><td>{pointsValue(preview.weeklyPoints * 4, preview)}</td></tr>
            <tr><th>Récompense à 9,99 €</th><td>{Math.ceil(999 / preview.centsPerPoint)} pts · {weeksToAfford(Math.ceil(999 / preview.centsPerPoint), 0, preview.weeklyPoints)} semaines parfaites</td></tr>
          </tbody>
        </table>
      </section>

      <button className="btn c-save" onClick={save}>Enregistrer</button>
      <SecondParent ctx={ctx} />
      <section className="card stack c-section">
        <SectionHead icon="mascot-coins" title="Actions" />
        <button className="btn sun" onClick={() => void settle()}>Faire le bilan de la semaine maintenant</button>
        <button className="btn ghost" onClick={onLogout}>Se déconnecter</button>
      </section>
    </div>
  );
}

function SecondParent({ ctx }: { ctx: ParentCtx }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const add = async () => {
    try {
      await api.addParent(form);
      ctx.toast(`${form.name} peut maintenant se connecter`);
      setForm({ name: "", email: "", password: "" });
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <section className="card stack c-section">
      <SectionHead icon="nav-kids" title="Ajouter un parent">
        <p className="muted small">L'autre parent aura son propre accès, sur son téléphone ou sur le web.</p>
      </SectionHead>
      <input className="input" placeholder="Prénom" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <input className="input" type="email" placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className="input" type="password" placeholder="Mot de passe provisoire (8 caractères min.)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <button className="btn ghost" disabled={!form.name || !form.email || form.password.length < 8} onClick={() => void add()}>Ajouter</button>
    </section>
  );
}
