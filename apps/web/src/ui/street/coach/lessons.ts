/** Le guide du petit joueur : il montre les premiers gestes, un par un, puis reste discret et revient seulement quand l'enfant tourne en rond. Règles pures. */
export type LessonId = "marche" | "regarde" | "fleche" | "parle";
export interface Lesson { id: LessonId; /** Avec les doigts, ou au clavier et à la souris. */ touch: string; keys: string }
export const LESSONS: readonly Lesson[] = [
  { id: "marche", touch: "Fais glisser le rond pour marcher", keys: "Appuie sur les flèches pour marcher" },
  { id: "regarde", touch: "Glisse ton doigt sur l'écran pour regarder", keys: "Glisse la souris pour regarder" },
  { id: "fleche", touch: "Suis les traces dorées", keys: "Suis les traces dorées" },
  { id: "parle", touch: "Appuie sur la bulle pour parler", keys: "Appuie sur la bulle pour parler" },
];
/** Ce que l'on voit de l'enfant à un instant. */
export interface Sight { hero: { x: number; z: number }; yaw: number; /** Pas jusqu'au but ; `null` : aucun but. */ far: number | null; goal: string; /** Quelqu'un est à portée de voix. */ near: boolean; /** Il lit, parle, regarde un film ou se bat. */ busy: boolean; talking: boolean }
export interface Coach {
  /** Rang de la leçon en cours ; après la dernière, il sait tout. */ step: number;
  /** Chemin fait et angle tourné pendant cette leçon. */ walked: number; turned: number;
  goal: string; /** Au plus près du but, et temps passé sans s'en approcher. */ best: number; still: number;
  /** Il cherche : on montre le chemin. */ lost: boolean;
  last: { x: number; z: number; yaw: number } | null;
}
export const LOST_AFTER = 25;
/** Gestes demandés : cinq pas, un quart de tour, arriver à portée de voix. */
const WALK = 5, TURN = 1.2, CLOSE = 1.5, LEAP = 6;
export const openCoach = (step: number): Coach => ({ step, walked: 0, turned: 0, goal: "", best: Infinity, still: 0, lost: false, last: null });

const DONE: Readonly<Record<LessonId, (c: Coach, s: Sight) => boolean>> = {
  marche: (c) => c.walked > WALK,
  regarde: (c) => c.turned > TURN,
  fleche: (_, s) => s.near || s.talking,
  parle: (_, s) => s.talking,
};
export const lessonOf = ({ step }: Coach): Lesson | null => LESSONS[step] ?? null;

/** Avance-t-il vers son but ? Un nouveau but remet tout à zéro. */
function seek(c: Coach, { goal, far, busy }: Sight, dt: number): Pick<Coach, "goal" | "best" | "still" | "lost"> {
  if (goal !== c.goal) return { goal, best: far ?? Infinity, still: 0, lost: false };
  if (busy || far === null) return { goal, best: c.best, still: c.still, lost: c.lost };
  const closer = far < c.best - CLOSE, still = closer ? 0 : c.still + dt;
  return { goal, best: closer ? far : c.best, still, lost: c.lost || still > LOST_AFTER };
}
export function watch(c: Coach, s: Sight, dt: number): Coach {
  const { last } = c, step = last ? Math.hypot(s.hero.x - last.x, s.hero.z - last.z) : 0, spin = last ? Math.abs(Math.atan2(Math.sin(s.yaw - last.yaw), Math.cos(s.yaw - last.yaw))) : 0;
  // Un saut d'un bout à l'autre du royaume n'est pas de la marche.
  const now: Coach = { ...c, ...seek(c, s, dt), last: { ...s.hero, yaw: s.yaw }, walked: c.walked + (step < LEAP ? step : 0), turned: c.turned + spin }, lesson = lessonOf(c);
  return lesson && DONE[lesson.id](now, s) ? { ...now, step: c.step + 1, walked: 0, turned: 0 } : now;
}
/** Faut-il dessiner le chemin par terre ? Pendant les leçons d'orientation, et quand il cherche. */
export const showsWay = (c: Coach): boolean => c.lost || lessonOf(c)?.id === "fleche";
/** Où commencer : celui qui a déjà joué connaît les gestes. */
export const startAt = (kept: string | null, played: boolean): number => { const step = Number(kept); return played ? LESSONS.length : Number.isInteger(step) && step > 0 ? Math.min(step, LESSONS.length) : 0; };
