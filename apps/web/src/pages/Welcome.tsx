import { useState, type FormEvent } from "react";
import { api, ApiError, tokenStore } from "../data/api";
import { artValue } from "../ui/art";
import { Art, Mascot } from "../ui/components";
import "./kid.css";

type Mode = "choose" | "login" | "signup" | "kid";
type Form = { email: string; password: string; name: string; familyName: string; code: string };
type SetField = (k: keyof Form) => (e: { target: { value: string } }) => void;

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
  const [mode, setMode] = useState<Mode>("choose");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Form>({ email: "", password: "", name: "", familyName: "", code: "" });
  const set: SetField = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "choose") return;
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
      <div className="w-hero">
        <Mascot pose="wave" size={mode === "choose" ? 168 : 112} />
        <h1 className="brand w-brand">Objectif<span> Enfant</span></h1>
        <p className="muted w-pitch">Des règles claires, des points chaque semaine, et des récompenses qu'on a vraiment méritées.</p>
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

function KidFields({ form, set }: { form: Form; set: SetField }) {
  return (
    <>
      <p className="muted">Demande à papa ou maman le code à 6 chiffres.</p>
      <input className="input code-input" inputMode="numeric" maxLength={6} placeholder="••••••" aria-label="Code à 6 chiffres"
        value={form.code} onChange={set("code")} autoFocus />
    </>
  );
}

function ParentFields({ mode, form, set }: { mode: "login" | "signup"; form: Form; set: SetField }) {
  return (
    <>
      {mode === "signup" && (
        <>
          <label className="field">Ton prénom<input className="input" value={form.name} onChange={set("name")} required /></label>
          <label className="field">Nom de la famille <span className="hint">facultatif</span><input className="input" value={form.familyName} onChange={set("familyName")} placeholder="Famille Martin" /></label>
        </>
      )}
      <label className="field">E-mail<input className="input" type="email" autoComplete="email" value={form.email} onChange={set("email")} required /></label>
      <label className="field">Mot de passe<input className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} value={form.password} onChange={set("password")} required /></label>
    </>
  );
}
