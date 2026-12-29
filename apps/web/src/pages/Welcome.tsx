import { useState, type FormEvent } from "react";
import { api, ApiError, tokenStore } from "../data/api";
import { artValue } from "../ui/art";
import { Art, Mascot } from "../ui/components";
import { Planet } from "../ui/Space";
import { usePlace } from "../ui/scene/store";
import { PasswordField } from "../ui/PasswordField";
import "./kid.css";

type Mode = "choose" | "login" | "signup" | "kid";
type Form = { email: string; password: string; confirm: string; name: string; familyName: string; code: string };
type SetValue = (k: keyof Form) => (value: string) => void;

export const MISMATCH = "Les deux mots de passe ne sont pas identiques";

const TITLES: Record<Exclude<Mode, "choose">, { pose: string; title: string; submit: string }> = {
  kid: { pose: "mascot-think", title: "Connecte ta tablette", submit: "C'est parti !" },
  login: { pose: "mascot-wave", title: "Bon retour !", submit: "Se connecter" },
  signup: { pose: "mascot-gift", title: "Créer l'espace famille", submit: "Créer mon compte" },
};

/** Appel d'authentification selon l'écran. */
export function authCall(mode: Exclude<Mode, "choose">, form: Form): Promise<{ token: string }> {
  if (mode === "login") return api.login({ email: form.email, password: form.password });
  if (mode === "signup") return api.signup({ email: form.email, password: form.password, name: form.name, familyName: form.familyName || undefined });
  return api.pair(form.code, navigator.userAgent.includes("Android") ? "Tablette Android" : "Navigateur");
}

export function Welcome({ onLogged }: { onLogged: () => void }) {
  usePlace("welcome");
  const [mode, setMode] = useState<Mode>("choose");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Form>({ email: "", password: "", confirm: "", name: "", familyName: "", code: "" });
  const set: SetValue = (k) => (value) => setForm((f) => ({ ...f, [k]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "choose") return;
    if (mode === "signup" && form.confirm !== form.password) return setError(MISMATCH);
    setBusy(true);
    setError(null);
    try {
      const res = await authCall(mode, form);
      tokenStore.set(res.token);
      onLogged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Oups, réessaie");
    } finally {
      setBusy(false);
    }
  }
  const back = () => { setMode("choose"); setError(null); };

  return (
    <div className="page w-page">
      <Floaters />
      <div className="w-hero">
        <Mascot pose="wave" size={mode === "choose" ? 168 : 112} />
        <h1 className="brand w-brand">Objectif<span> Enfant</span></h1>
        <p className="muted w-pitch">Des règles claires, des points à garder chaque jour, et des récompenses qu'on a vraiment méritées.</p>
      </div>
      {mode === "choose" ? (
        <Choice onPick={setMode} />
      ) : (
        <form className="card w-form" onSubmit={submit}>
          <div className="w-form-head">
            <Art value={artValue(TITLES[mode].pose)} size={64} />
            <h2>{TITLES[mode].title}</h2>
          </div>
          {mode === "kid" ? <KidFields form={form} set={set} /> : <ParentFields mode={mode} form={form} set={set} />}
          {error && <div className="pill red w-error" role="alert">{error}</div>}
          <button className="btn block" disabled={busy}>{busy ? "Un instant…" : TITLES[mode].submit}</button>
          <div className="row spread small">
            <button type="button" className="icon-btn small" onClick={back}>← Retour</button>
            {mode === "login" && <button type="button" className="icon-btn small" onClick={() => setMode("signup")}>Pas encore de compte ?</button>}
            {mode === "signup" && <button type="button" className="icon-btn small" onClick={() => setMode("login")}>Déjà un compte ?</button>}
          </div>
        </form>
      )}
    </div>
  );
}

/** Animaux sur leur planète, autour du titre sur grand écran : clé, position en %, taille et couleur. Décoratifs. */
const FLOATERS: ReadonlyArray<readonly [string, number, number, number, string]> = [
  ["av-fox", 6, 8, 150, "#4C8DFF"], ["av-octopus", 11, 41, 112, "#FFC94D"], ["av-robot", 2.5, 63, 136, "#FF7AB6"],
  ["av-dino", 82, 9, 146, "#FF9A4D"], ["av-unicorn", 80, 42, 116, "#8E62F5"], ["av-penguin", 85, 69, 140, "#2ED3A0"],
];

function Floaters() {
  return (
    <div className="w-float" aria-hidden="true">
      {FLOATERS.map(([key, left, top, size, color]) => (
        <span key={key} className="w-item" style={{ left: `${left}%`, top: `${top}%`, width: size }}><Planet color={color} /><Art value={artValue(key)} size={size * 0.62} /></span>
      ))}
    </div>
  );
}

function Choice({ onPick }: { onPick: (m: Mode) => void }) {
  return (
    <div className="w-choice">
      <button type="button" className="card w-card w-parent" onClick={() => onPick("login")}>
        <Art value={artValue("mascot-coins")} size={112} />
        <span className="w-card-title">Je suis un parent</span>
        <span className="muted">Gérer les points, les règles et les récompenses</span>
      </button>
      <button type="button" className="card w-card w-kid" onClick={() => onPick("kid")}>
        <Art value={artValue("nav-kids")} size={112} />
        <span className="w-card-title">Je suis un enfant</span>
        <span className="muted">Voir mes points et ma boutique</span>
      </button>
    </div>
  );
}

function KidFields({ form, set }: { form: Form; set: SetValue }) {
  return (
    <>
      <p className="muted">Demande à papa ou maman le code à 6 chiffres.</p>
      <input className="input code-input" inputMode="numeric" maxLength={6} placeholder="••••••" aria-label="Code à 6 chiffres"
        value={form.code} onChange={(e) => set("code")(e.target.value)} autoFocus />
    </>
  );
}

function ParentFields({ mode, form, set }: { mode: "login" | "signup"; form: Form; set: SetValue }) {
  const signup = mode === "signup";
  return (
    <>
      {signup && (
        <>
          <label className="field">Ton prénom<input className="input" value={form.name} onChange={(e) => set("name")(e.target.value)} required /></label>
          <label className="field">Nom de la famille <span className="hint">facultatif</span><input className="input" value={form.familyName} onChange={(e) => set("familyName")(e.target.value)} placeholder="Famille Martin" /></label>
        </>
      )}
      <label className="field">E-mail<input className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email")(e.target.value)} required /></label>
      <PasswordField label="Mot de passe" hint={signup ? "8 caractères minimum" : undefined} autoComplete={signup ? "new-password" : "current-password"}
        minLength={8} required value={form.password} onChange={set("password")} />
      {signup && <PasswordField label="Confirmation" hint="retape-le pour éviter une faute de frappe" autoComplete="new-password" required value={form.confirm} onChange={set("confirm")} />}
    </>
  );
}
