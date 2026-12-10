import { useState, type FormEvent } from "react";
import { api, ApiError, tokenStore } from "../data/api";

type Mode = "choose" | "login" | "signup" | "kid";

export function Welcome({ onLogged }: { onLogged: () => void }) {
  const [mode, setMode] = useState<Mode>("choose");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", name: "", familyName: "", code: "" });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res =
        mode === "login" ? await api.login({ email: form.email, password: form.password })
        : mode === "signup" ? await api.signup({ email: form.email, password: form.password, name: form.name, familyName: form.familyName || undefined })
        : await api.pair(form.code, navigator.userAgent.includes("Android") ? "Tablette Android" : "Navigateur");
      tokenStore.set(res.token);
      onLogged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Oups, réessaie");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page stack" style={{ maxWidth: 680 }}>
      <div className="hero stack" style={{ alignItems: "center" }}>
        <img className="logo" src="/icon.svg" alt="" />
        <h1>Objectif Enfant</h1>
        <p className="muted" style={{ margin: 0 }}>Des règles claires, des points chaque semaine, et des récompenses qu'on a vraiment méritées.</p>
      </div>

      {mode === "choose" && (
        <div className="choice">
          <div className="card clickable" onClick={() => setMode("login")}>
            <div className="emoji">🧑‍🍼</div>
            <h2>Je suis un parent</h2>
            <p className="muted">Gérer les points, les règles et les récompenses</p>
          </div>
          <div className="card clickable" onClick={() => setMode("kid")}>
            <div className="emoji">🧒</div>
            <h2>Je suis un enfant</h2>
            <p className="muted">Voir mes points et ma boutique</p>
          </div>
        </div>
      )}

      {mode !== "choose" && (
        <form className="card stack" onSubmit={submit} style={{ maxWidth: 460, margin: "0 auto", width: "100%" }}>
          {mode === "kid" ? (
            <>
              <h2>Connecte ta tablette 📲</h2>
              <p className="muted" style={{ margin: 0 }}>Demande à papa ou maman le code à 6 chiffres.</p>
              <input className="input code-input" inputMode="numeric" maxLength={6} placeholder="••••••" value={form.code} onChange={set("code")} autoFocus />
            </>
          ) : (
            <>
              <h2>{mode === "login" ? "Bon retour ! 👋" : "Créer l'espace famille ✨"}</h2>
              {mode === "signup" && (
                <>
                  <label className="field">Ton prénom<input className="input" value={form.name} onChange={set("name")} required /></label>
                  <label className="field">Nom de la famille <span className="hint">facultatif</span><input className="input" value={form.familyName} onChange={set("familyName")} placeholder="Famille Martin" /></label>
                </>
              )}
              <label className="field">E-mail<input className="input" type="email" autoComplete="email" value={form.email} onChange={set("email")} required /></label>
              <label className="field">Mot de passe<input className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} value={form.password} onChange={set("password")} required /></label>
            </>
          )}
          {error && <div className="pill red" style={{ padding: 10 }}>{error}</div>}
          <button className="btn block" disabled={busy}>{busy ? "Un instant…" : mode === "kid" ? "C'est parti !" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
          <div className="row spread small">
            <button type="button" className="icon-btn small" onClick={() => { setMode("choose"); setError(null); }}>← Retour</button>
            {mode === "login" && <button type="button" className="icon-btn small" onClick={() => setMode("signup")}>Pas encore de compte ?</button>}
            {mode === "signup" && <button type="button" className="icon-btn small" onClick={() => setMode("login")}>Déjà un compte ?</button>}
          </div>
        </form>
      )}
    </div>
  );
}
