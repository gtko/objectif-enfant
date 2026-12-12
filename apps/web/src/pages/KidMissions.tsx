import type { Mission } from "../data/types";
import { Art } from "../ui/components";
import { missionsHint, waitingLabel } from "../ui/auto";
import { plural } from "../ui/format";

type Tone = "todo" | "wait" | "done" | "no";

/** Ce que dit la tuile d'une mission selon son état : à cocher, en attente d'un parent, validée ou refusée. */
export function missionState(m: Pick<Mission, "status" | "points">, auto = false): { tone: Tone; label: string } {
  if (m.status === "pending") return { tone: "wait", label: waitingLabel(auto) };
  if (m.status === "approved") return { tone: "done", label: "Validé, bravo !" };
  if (m.status === "refused") return { tone: "no", label: "Pas cette fois" };
  return { tone: "todo", label: `Je l'ai fait ! (+${plural(m.points, "point")})` };
}

/** Titres des missions qu'un parent vient de valider depuis le dernier affichage (elles étaient en attente). */
export function freshlyApproved(before: readonly Mission[], after: readonly Mission[]): string[] {
  const waiting = new Set(before.filter((m) => m.status === "pending").map((m) => m.id));
  return after.filter((m) => m.status === "approved" && waiting.has(m.id)).map((m) => m.title);
}

/** L'annonce sur la tablette quand un parent valide. */
export const approvedNews = (titles: readonly string[]): string =>
  titles.length === 1 ? `Mission validée : ${titles[0]}. Bravo !` : `${titles.length} missions validées. Bravo !`;

interface MissionsProps { missions: readonly Mission[]; paused: boolean; auto?: boolean; onClaim: (m: Mission) => void; onCancel: (m: Mission) => void }

/**
 * Mes missions : l'enfant coche ce qu'il a fait ; un parent valide avec lui le soir, ou (auto) c'est compté tout seul au bilan.
 * Un appui sur une mission en attente la décoche.
 */
export function Missions({ missions, paused, auto = false, onClaim, onCancel }: MissionsProps) {
  if (missions.length === 0 || paused) return null;
  return (
    <section className="k-section k-missions-box" aria-label="Mes missions">
      <h2>Mes missions</h2>
      <p className="muted small" style={{ margin: 0 }}>{missionsHint(auto)}</p>
      <ul className="k-missions">
        {missions.map((m) => {
          const state = missionState(m, auto);
          const locked = state.tone === "done" || state.tone === "no";
          return (
            <li key={m.id}>
              <button type="button" className={`k-mission ${state.tone}`} disabled={locked} aria-pressed={state.tone === "wait"}
                onClick={() => (m.status === null ? onClaim(m) : onCancel(m))}>
                <Art value={m.emoji} size={44} />
                <span className="k-mission-title">{m.title}</span>
                <span className="k-mission-state">{state.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
