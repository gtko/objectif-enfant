/** Les techniques du héros : une toutes les deux villes, une seule prête à la fois. Règles pures. */
import type { Reach } from "../bestiaire/rules";
import type { Save } from "../quest";
import { CHAPTERS, QUESTS } from "../tale/chapters";

export const SKILL_IDS = ["tourbillon", "bouclier", "elan", "soin", "souffle"] as const;
export type SkillId = (typeof SKILL_IDS)[number];
export interface Skill {
  name: string; note: string; /** Apprise à la fin de ce chapitre. */ chapter: number; /** Secondes de repos. */ rest: number;
  /** Coup donné : nombre de fois la force du héros, et où il porte. */
  blow?: { times: number; reach: Reach };
  /** Secondes sans pouvoir être blessé, cœurs rendus, mètres parcourus d'un bond. */
  guard?: number; heal?: number; dash?: number;
}
export const SKILLS: Readonly<Record<SkillId, Skill>> = {
  tourbillon: { name: "Tourbillon", note: "Frappe toutes les bêtes autour de toi", chapter: 2, rest: 8, blow: { times: 2, reach: { far: 3.4, arc: Math.PI } } },
  bouclier: { name: "Bulle magique", note: "Rien ne peut te blesser pendant 4 secondes", chapter: 4, rest: 14, guard: 4 },
  elan: { name: "Élan", note: "Fonce droit devant et bouscule tout", chapter: 6, rest: 6, dash: 6, guard: 0.6, blow: { times: 2, reach: { far: 6, arc: 0.5 } } },
  soin: { name: "Soin", note: "Rend 2 cœurs", chapter: 8, rest: 30, heal: 2 },
  souffle: { name: "Souffle de dragon", note: "Une grande flamme devant toi, trois fois plus forte", chapter: 10, rest: 16, blow: { times: 3, reach: { far: 7, arc: 0.7 } } },
};
export const isLearnt = ({ tale }: Pick<Save, "tale">, id: SkillId): boolean => QUESTS.every((q, i) => q.chapter > SKILLS[id].chapter || i < tale);
export const learnt = (save: Pick<Save, "tale">): SkillId[] => SKILL_IDS.filter((id) => isLearnt(save, id));
/** La technique du bouton : celle que l'enfant a choisie, sinon la dernière apprise. */
export function skillOf(save: Pick<Save, "tale" | "skill">): SkillId | null {
  const known = learnt(save);
  return known.find((id) => id === save.skill) ?? known.at(-1) ?? null;
}
export const chapterName = (id: SkillId): string => CHAPTERS[SKILLS[id].chapter - 1] ?? "";
export const skillIn = (raw: unknown): SkillId | null => SKILL_IDS.find((id) => id === raw) ?? null;
