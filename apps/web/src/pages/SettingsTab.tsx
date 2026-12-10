import { useState } from "react";
import { weeksToAfford } from "@objectif-enfant/core";
import { api } from "../data/api";
import { SectionHead } from "../ui/components";
import { DAYS, money, pointsValue } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import { ParentsSection } from "./ParentsSection";
import "./config.css";

export function SettingsTab({ ctx, meId, onLogout }: { ctx: ParentCtx; meId: string | null; onLogout: () => void }) {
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
      <ParentsSection ctx={ctx} meId={meId} />
      <section className="card stack c-section">
        <SectionHead icon="mascot-coins" title="Actions" />
        <button className="btn sun" onClick={() => void settle()}>Faire le bilan de la semaine maintenant</button>
        <button className="btn ghost" onClick={onLogout}>Se déconnecter</button>
      </section>
    </div>
  );
}
