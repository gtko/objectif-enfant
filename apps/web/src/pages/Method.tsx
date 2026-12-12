import type { Family } from "../data/types";
import { autoClaimsHelp } from "../ui/auto";
import { SectionHead } from "../ui/components";
import { JOKER_CHOICES, methodHelp } from "../ui/positive";
import { rhythmWords } from "../ui/format";

type MethodForm = Pick<Family, "positive" | "jokers" | "jokerPrivilege" | "autoClaims">;

/** Privilège proposé en exemple, selon le rythme. */
const privilegeHint = (daily: boolean): string => (daily ? "Ex. l'histoire du soir, 15 minutes d'écran" : "Ex. le film du samedi");

/**
 * La méthode : classique (la période commence pleine et une règle oubliée retire des points)
 * ou positive (elle part de zéro, ne fait que monter, et une règle oubliée coûte un joker lié à un privilège).
 */
export function MethodSection({ preview, setForm }: { preview: Family; setForm: (patch: Partial<MethodForm>) => void }) {
  const { daily, period } = rhythmWords(preview);
  const choices = JOKER_CHOICES.includes(preview.jokers) ? JOKER_CHOICES : [...JOKER_CHOICES, preview.jokers].sort((a, b) => a - b);
  return (
    <section className="card stack c-section">
      <SectionHead icon="bh-star" title="La méthode" />
      <label className="field">Façon de compter les points <span className="hint">la méthode positive valorise les efforts, sans jamais retirer de points</span>
        <select className="input" value={preview.positive ? "positive" : "classic"} onChange={(e) => setForm({ positive: e.target.value === "positive" })}>
          <option value="classic">Classique : on garde ses points</option>
          <option value="positive">Positive : on part de zéro et ça ne fait que monter</option>
        </select>
      </label>
      {preview.positive && (
        <>
          <label className="field">Jokers par {period} <span className="hint">une règle oubliée en coûte un ; ils reviennent tous à chaque nouvelle {period}</span>
            <select className="input" value={preview.jokers} onChange={(e) => setForm({ jokers: Number(e.target.value) })}>
              {choices.map((n) => <option key={n} value={n}>{n === 0 ? "Pas de joker : la règle oubliée est seulement notée" : `${n} joker${n > 1 ? "s" : ""}`}</option>)}
            </select>
          </label>
          {preview.jokers > 0 && (
            <label className="field">Privilège gardé tant qu'il reste un joker <span className="hint">dis-le avec les mots de l'enfant</span>
              <input className="input" maxLength={80} value={preview.jokerPrivilege} placeholder={privilegeHint(daily)} onChange={(e) => setForm({ jokerPrivilege: e.target.value })} />
            </label>
          )}
        </>
      )}
      <p className="muted small">{methodHelp(preview)}</p>
      <label className="field">Missions cochées par l'enfant <span className="hint">ce qu'il déclare avoir fait sur sa tablette</span>
        <select className="input" value={preview.autoClaims ? "auto" : "parent"} onChange={(e) => setForm({ autoClaims: e.target.value === "auto" })}>
          <option value="parent">Un parent les valide avec lui</option>
          <option value="auto">Comptées toutes seules au bilan</option>
        </select>
      </label>
      <p className="muted small">{autoClaimsHelp(preview.autoClaims)}</p>
    </section>
  );
}
