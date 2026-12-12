import { useState } from "react";
import { ALL_DAYS, isDaily, pointsPerWeek } from "@objectif-enfant/core";
import { api } from "../data/api";
import type { Family } from "../data/types";
import { SectionHead } from "../ui/components";
import { afford, DAYS, interestOn, interestWhen, money, pointsValue, rhythmWords, streakReady, waitText } from "../ui/format";
import { dailyHelp } from "../ui/auto";
import { methodWords } from "../ui/positive";
import { MethodSection } from "./Method";
import type { ParentCtx } from "./ParentApp";
import { ParentsSection } from "./ParentsSection";
import "./config.css";

type Form = Pick<Family, "name" | "periodPoints" | "centsPerPoint" | "settleDays" | "settleHour" | "timezone" | "interestPercent" | "streakBonus" | "positive" | "jokers" | "jokerPrivilege" | "autoClaims">;
type SetForm = (patch: Partial<Form>) => void;

/** Réglages proposés quand on change de rythme : 50 points le vendredi à 18 h, ou 10 points chaque soir à 20 h. */
export const WEEKLY_PRESET = { periodPoints: 50, settleDays: [5], settleHour: 18 };
export const DAILY_PRESET = { periodPoints: 10, settleDays: [...ALL_DAYS], settleHour: 20 };
/** Taux d'intérêt proposés, en pourcentage par semaine (0 = pas d'intérêts). */
export const INTEREST_RATES = [0, 2, 5, 10];
/** Bonus de série proposés, en points (0 = pas de bonus). */
export const STREAK_BONUSES = [0, 5, 10, 20];
/** Jours dans l'ordre du calendrier français, du lundi au dimanche. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const sameDays = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join();

export function SettingsTab({ ctx, meId, onLogout }: { ctx: ParentCtx; meId: string | null; onLogout: () => void }) {
  const f = ctx.data.family;
  const [form, setFormState] = useState<Form>({ name: f.name, periodPoints: f.periodPoints, centsPerPoint: f.centsPerPoint, settleDays: f.settleDays, settleHour: f.settleHour, timezone: f.timezone, interestPercent: f.interestPercent, streakBonus: f.streakBonus, positive: f.positive, jokers: f.jokers, jokerPrivilege: f.jokerPrivilege, autoClaims: f.autoClaims });
  const setForm: SetForm = (patch) => setFormState((old) => ({ ...old, ...patch }));
  const save = async () => {
    const changesRhythm = !sameDays(form.settleDays, f.settleDays);
    if (changesRhythm && !window.confirm("Changer de rythme fait le bilan tout de suite : les points en cours vont dans les cagnottes. Continuer ?")) return;
    try {
      const r = await api.updateFamily(form);
      await ctx.reload();
      ctx.toast(r.settled > 0 ? `Réglages enregistrés, bilan fait pour ${r.settled} enfant(s)` : "Réglages enregistrés");
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <div className="stack c-settings">
      <RhythmSection form={form} setForm={setForm} />
      <MethodSection preview={{ ...f, ...form }} setForm={setForm} />
      <ValueSection preview={{ ...f, ...form }} setForm={setForm} />
      <SavingsSection preview={{ ...f, ...form }} setForm={setForm} />
      <StreakSection preview={{ ...f, ...form }} setForm={setForm} />
      <button className="btn c-save" onClick={() => void save()}>Enregistrer</button>
      <ParentsSection ctx={ctx} meId={meId} />
      <ActionsSection ctx={ctx} onLogout={onLogout} />
    </div>
  );
}

function RhythmSection({ form, setForm }: { form: Form; setForm: SetForm }) {
  const words = rhythmWords(form);
  const said = methodWords(form);
  const hours = Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h} h</option>);
  return (
    <section className="card stack c-section">
      <SectionHead icon="bh-clock" title="Le rythme" />
      <label className="field">Nom de la famille<input className="input" value={form.name} onChange={(e) => setForm({ name: e.target.value })} /></label>
      <label className="field">Les points se gagnent
        <select className="input" value={words.daily ? "day" : "week"} onChange={(e) => setForm(e.target.value === "day" ? DAILY_PRESET : WEEKLY_PRESET)}>
          <option value="week">Chaque semaine</option>
          <option value="day">Chaque jour</option>
        </select>
      </label>
      <label className="field">{said.setting} <span className="hint">c'est aussi le maximum gagnable {words.per}</span>
        <input className="input" type="number" min={1} max={1000} value={form.periodPoints} onChange={(e) => setForm({ periodPoints: Number(e.target.value) })} />
      </label>
      {words.daily && <DayChips days={form.settleDays} onChange={(settleDays) => setForm({ settleDays })} />}
      <div className="row wrap">
        {!words.daily && (
          <label className="field" style={{ flex: 1 }}>Jour du bilan
            <select className="input" value={form.settleDays[0]} onChange={(e) => setForm({ settleDays: [Number(e.target.value)] })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
          </label>
        )}
        <label className="field" style={{ flex: 1 }}>{words.daily ? "Heure de la validation automatique" : "Heure"}
          <select className="input" value={form.settleHour} onChange={(e) => setForm({ settleHour: Number(e.target.value) })}>{hours}</select>
        </label>
      </div>
      <label className="field">Fuseau horaire<input className="input" value={form.timezone} onChange={(e) => setForm({ timezone: e.target.value })} /></label>
      <p className="muted small">
        {words.daily
          ? dailyHelp(form.settleHour, said.atBilan)
          : `Le jour du bilan, les ${said.atBilan} de la semaine vont dans la cagnotte.`}
        {" "}Changer de rythme fait le bilan tout de suite, changer l'heure s'applique dès la {words.period} en cours ; les autres réglages s'appliquent à la {words.period} suivante.
      </p>
    </section>
  );
}

/** Jours où la journée se valide (rythme quotidien) : au moins deux, sinon c'est le rythme hebdomadaire. */
function DayChips({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  const toggle = (d: number) => onChange(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);
  return (
    <div className="field">Jours de validation
      <div className="c-days" role="group" aria-label="Jours de validation">
        {WEEK_ORDER.map((d) => (
          <button key={d} type="button" className="c-day" aria-pressed={days.includes(d)} disabled={days.includes(d) && days.length <= 2} onClick={() => toggle(d)}>
            {DAYS[d]?.slice(0, 3)}.
          </button>
        ))}
      </div>
    </div>
  );
}

function ValueSection({ preview, setForm }: { preview: Family; setForm: SetForm }) {
  const words = rhythmWords(preview);
  const week = pointsPerWeek(preview);
  const robux = Math.ceil(999 / preview.centsPerPoint);
  return (
    <section className="card stack c-section">
      <SectionHead icon="coin" title="Valeur des points" />
      <label className="field">Valeur d'un point en centimes <span className="hint">5 centimes conseillé : 800 Robux (9,99 €) = 200 pts</span>
        <input className="input" type="number" min={1} max={10000} value={preview.centsPerPoint} onChange={(e) => setForm({ centsPerPoint: Number(e.target.value) })} />
      </label>
      <table className="bareme">
        <tbody>
          <tr><th>1 point</th><td>{money(preview.centsPerPoint, preview)}</td></tr>
          {words.daily && <tr><th>Une journée parfaite ({preview.periodPoints} pts)</th><td>{pointsValue(preview.periodPoints, preview)}</td></tr>}
          <tr><th>Une semaine parfaite ({week} pts)</th><td>{pointsValue(week, preview)}</td></tr>
          <tr><th>Un mois parfait (≈ 4 semaines)</th><td>{pointsValue(week * 4, preview)}</td></tr>
          <tr><th>Récompense à 9,99 €</th><td>{robux} pts · {waitText(afford(robux, 0, preview))}</td></tr>
        </tbody>
      </table>
    </section>
  );
}

/** Intérêts sur l'épargne : la cagnotte gardée sans achat grossit chaque semaine. */
function SavingsSection({ preview, setForm }: { preview: Family; setForm: SetForm }) {
  const rate = preview.interestPercent;
  const rates = INTEREST_RATES.includes(rate) ? INTEREST_RATES : [...INTEREST_RATES, rate].sort((a, b) => a - b);
  return (
    <section className="card stack c-section">
      <SectionHead icon="mascot-coins" title="L'épargne" />
      <label className="field">Intérêts sur la cagnotte <span className="hint">pour récompenser l'enfant qui garde ses points</span>
        <select className="input" value={rate} onChange={(e) => setForm({ interestPercent: Number(e.target.value) })}>
          {rates.map((r) => <option key={r} value={r}>{r === 0 ? "Pas d'intérêts" : `${r} % par semaine`}</option>)}
        </select>
      </label>
      <p className="muted small">
        {rate > 0
          ? `Chaque ${interestWhen(preview)}, la cagnotte d'un enfant qui n'a rien acheté de la semaine grossit de ${rate} %, sans dépasser ${pointsPerWeek(preview)} points (une semaine parfaite). Exemple : 200 points gardés rapportent ${interestOn(200, preview)} points.`
          : "Avec des intérêts, une cagnotte gardée sans achat grossit chaque semaine : les gros cadeaux arrivent plus vite et l'enfant apprend à épargner."}
      </p>
    </section>
  );
}

/** Séries souples : un bonus de fin de semaine pour 5 bonnes journées sur 7, avec le droit à l'erreur. */
function StreakSection({ preview, setForm }: { preview: Family; setForm: SetForm }) {
  const bonus = preview.streakBonus;
  const bonuses = STREAK_BONUSES.includes(bonus) ? STREAK_BONUSES : [...STREAK_BONUSES, bonus].sort((a, b) => a - b);
  const ready = streakReady(preview);
  return (
    <section className="card stack c-section">
      <SectionHead icon="mascot-cheer" title="Les séries" />
      <label className="field">Bonus de série <span className="hint">pour récompenser la régularité, sans punir un jour raté</span>
        <select className="input" value={bonus} disabled={!ready} onChange={(e) => setForm({ streakBonus: Number(e.target.value) })}>
          {bonuses.map((b) => <option key={b} value={b}>{b === 0 ? "Pas de bonus" : `+${b} points par semaine réussie`}</option>)}
        </select>
      </label>
      <p className="muted small">{streakHelp(preview, ready)}</p>
    </section>
  );
}

/** Explication de la carte « Les séries », selon le rythme et le bonus choisis. */
export function streakHelp(f: Pick<Family, "streakBonus" | "periodPoints" | "settleDays" | "settleHour"> & { positive?: boolean }, ready: boolean): string {
  if (!ready) return "Les séries demandent des points validés au moins 5 jours par semaine : choisis « Chaque jour » dans le rythme pour les activer.";
  const good = Math.ceil(f.periodPoints * 0.8);
  const kept = f.positive ? "points gagnés" : "points gardés";
  if (f.streakBonus <= 0) return `Avec un bonus, 5 bonnes journées sur 7 (au moins ${good} ${kept} sur ${f.periodPoints}) rapportent des points en plus : rater un jour ou deux ne remet pas tout à zéro.`;
  return `Chaque ${interestWhen(f)}, l'enfant qui a réussi 5 journées sur 7 (au moins ${good} ${kept} sur ${f.periodPoints}) reçoit ${f.streakBonus} points en plus dans sa cagnotte. Un enfant qui n'est pas là tous les jours a droit à moins d'écarts.`;
}

function ActionsSection({ ctx, onLogout }: { ctx: ParentCtx; onLogout: () => void }) {
  const daily = isDaily(ctx.data.family.settleDays);
  const settle = async () => {
    const question = daily
      ? "Valider la journée maintenant ? Les points restants vont dans les cagnottes et la journée suivante commence."
      : "Faire le bilan maintenant ? Les points de la semaine vont dans les cagnottes et une nouvelle semaine commence.";
    if (!window.confirm(question)) return;
    try {
      const r = await api.settleNow();
      await ctx.reload();
      const already = daily ? "Journée déjà validée" : "Bilan déjà fait pour cette semaine";
      ctx.toast(r.settled > 0 ? `Bilan fait pour ${r.settled} enfant(s)` : already);
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <section className="card stack c-section">
      <SectionHead icon="nav-settings" title="Actions" />
      <button className="btn sun" onClick={() => void settle()}>{daily ? "Valider la journée maintenant" : "Faire le bilan de la semaine maintenant"}</button>
      <button className="btn ghost" onClick={onLogout}>Se déconnecter</button>
    </section>
  );
}
