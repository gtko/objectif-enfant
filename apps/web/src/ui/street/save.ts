/** La partie est gardée sur l'appareil : écus, achats, missions, histoire, sac. */
import { LOOTS } from "./bestiaire/species";
import { beatenIn } from "./late/book";
import { picksIn } from "./late/stars";
import { lookIn } from "./kid/look";
import { LEVELS } from "./missions";
import { FRESH, type Save } from "./quest";
import { readCounts } from "./recolte/bag";
import { TOWNS } from "./region/atlas";
import { skillIn } from "./skills/skills";
import { campIn } from "./tale/camp";
import { toolsIn } from "./tools/tools";

const KEY = "oe.rue.save";
export const hasSave = (): boolean => localStorage.getItem(KEY) !== null;
const COUNTS = ["coins", "mission", "hunt", "potions", "kills", "chore", "tale", "stage", "tally", "xp", "tower", "dust", "dry", "giant"] as const;
const lootsIn = (raw: unknown): Save["loots"] => (typeof raw === "object" && raw !== null ? Object.fromEntries(Object.entries(raw).filter((e): e is [string, number] => e[0] in LOOTS && Number.isInteger(e[1]) && e[1] > 0)) : {});
const townsIn = (raw: unknown): string[] => TOWNS.map((t) => t.id as string).filter((id) => id === "valdore" || (Array.isArray(raw) && raw.includes(id)));
export function readSave(): Save {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Save> | null, save = { ...FRESH, ...kept };
    const sound = COUNTS.every((key) => Number.isInteger(save[key]) && save[key] >= 0) && LEVELS.includes(save.level) && Array.isArray(save.owned);
    const album = readCounts(save.album);
    return sound ? { ...save, bag: readCounts(save.bag), album, tools: toolsIn(kept?.tools, album, save.xp), loots: lootsIn(save.loots), camp: campIn(save.camp), picks: picksIn(save.picks), beaten: beatenIn(save.beaten), golds: beatenIn(save.golds), skill: skillIn(save.skill), look: lookIn(save.look), seen: townsIn(save.seen) } : FRESH;
  } catch {
    return FRESH;
  }
}
export function keepSave(save: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* mémoire pleine ou interdite : on joue quand même */ }
}
