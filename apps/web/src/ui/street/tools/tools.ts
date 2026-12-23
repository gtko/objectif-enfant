/** Les outils de récolte : la forge les prête. Couper demande une serpe, abattre une hache, creuser une pioche ; cueillir se fait à la main. Règles pures. */
import type { Npc } from "../missions";
import { type Line, type Save, say } from "../quest";
import { RESOURCES, resourceOf } from "../recolte/catalogue";
import type { Chore } from "../tale/chapters";
import { levelOf } from "../tale/ranks";

export const TOOLS = {
  serpe: { name: "une serpe", from: 1, tip: "Aldric te prête sa serpe et sa hache. La serpe coupe le blé, la hache coupe le bois. Appuie quand l'aiguille est dans la zone dorée !" },
  hache: { name: "une hache", from: 1, tip: "Voici une hache bien solide. Vise le tronc, et prends ton élan !" },
  pioche: { name: "une pioche", from: 2, tip: "Voici une pioche de forgeron. Tape fort sur la pierre, elle finira par céder !" },
} as const;
export type ToolId = keyof typeof TOOLS;
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];
/** Ceux qui prêtent les outils : Aldric à Valdoré, Berta à Fort-Caillou. */
export const LENDERS: readonly Npc[] = ["smith", "berta"];

/** L'outil d'une ressource ; `null` si la main suffit. */
export function toolFor(id: string): ToolId | null {
  if (id === "bois") return "hache";
  const gesture = resourceOf(id)?.gesture;
  return gesture === "couper" ? "serpe" : gesture === "creuser" ? "pioche" : null;
}
/** L'outil qui manque pour récolter cette ressource. */
export function missingFor(save: Save, id: string): ToolId | null {
  const tool = toolFor(id);
  return tool && !save.tools.includes(tool) ? tool : null;
}
export const missingChore = (save: Save, chore: Chore | null): ToolId | null => (chore?.do === "gather" ? missingFor(save, chore.id) : null);

/** Aller à la forge : on repart avec l'outil demandé et tous ceux de son niveau, pour ne pas revenir à chaque fois. */
export function lend(save: Save, who: Npc, wanted: ToolId | null): { save: Save; line: Line } | null {
  if (!LENDERS.includes(who)) return null;
  const level = levelOf(save.xp), fresh = TOOL_IDS.filter((id) => !save.tools.includes(id) && (id === wanted || TOOLS[id].from <= level)), [first] = fresh;
  if (!first) return null;
  return { save: { ...save, tools: [...save.tools, ...fresh] }, line: { ...say(who, TOOLS[first].tip, `outil-${first}`), teller: "conteur" } };
}
/** Une partie commencée avant les outils garde ce qu'elle savait déjà faire. */
export function toolsIn(raw: unknown, album: Save["album"], xp: number): ToolId[] {
  if (Array.isArray(raw)) return TOOL_IDS.filter((id) => raw.includes(id));
  const used = new Set(RESOURCES.filter(({ id }) => id in album).map(({ id }) => toolFor(id)));
  return TOOL_IDS.filter((id) => used.has(id) || (used.size > 0 && TOOLS[id].from <= levelOf(xp)));
}
