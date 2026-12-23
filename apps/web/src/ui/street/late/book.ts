/** Le livre du héros : les cinématiques déjà vues et les bêtes déjà battues. Règles pures. */
import { IDS, SPECIES, type SpeciesId, speciesOf } from "../bestiaire/species";
import type { Save } from "../quest";
import { CHAPTERS, QUESTS } from "../tale/chapters";
import type { SceneId } from "../tale/scenes";

export interface Page { id: SceneId; title: string }
export interface Chapter { name: string; pages: readonly Page[] }
/** Chapitre par chapitre, les scènes passées ; plusieurs scènes d'une même quête sont numérotées. */
export function storyOf({ tale, stage }: Pick<Save, "tale" | "stage">): Chapter[] {
  return CHAPTERS.map((name, i) => ({
    name,
    pages: QUESTS.flatMap((quest, n) => {
      if (quest.chapter !== i + 1) return [];
      const scenes = quest.steps.flatMap((step, at) => (step.do === "scene" ? [{ id: step.id, past: n < tale || (n === tale && at < stage) }] : []));
      return scenes.map(({ id, past }, k) => ({ id, past, title: scenes.length > 1 ? `${quest.name} (${k + 1})` : quest.name })).filter((page) => page.past).map(({ id, title }) => ({ id, title }));
    }),
  })).filter((chapter) => chapter.pages.length > 0);
}

export type Beaten = Readonly<Partial<Record<SpeciesId, number>>>;
export const noteBeast = (beaten: Beaten, id: SpeciesId): Beaten => ({ ...beaten, [id]: (beaten[id] ?? 0) + 1 });
export const beastsOf = (animals: boolean): SpeciesId[] => IDS.filter((id) => speciesOf(id).animal === animals);
/** Compte relu depuis l'appareil. */
export const beatenIn = (raw: unknown): Beaten => (typeof raw === "object" && raw !== null ? Object.fromEntries(Object.entries(raw).filter(([id, n]) => id in SPECIES && Number.isInteger(n) && (n as number) > 0)) : {});
