import { useId, useState } from "react";

interface Props {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  /** « current-password » à la connexion, « new-password » partout où on en choisit un. */
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  required?: boolean;
}

/** Champ mot de passe avec bouton « Afficher », pour relire ce qu'on tape avant de valider. */
export function PasswordField({ label, hint, value, onChange, autoComplete, minLength, required }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="hint">{hint}</span>}
      <div className="pw-wrap">
        <input id={id} className="input" type={shown ? "text" : "password"} autoComplete={autoComplete} minLength={minLength}
          required={required} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="pw-toggle" aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? "Masquer" : "Afficher"}
        </button>
      </div>
    </div>
  );
}
