/** La partie est gardée sur l'appareil : écus, achats, missions. */
import { LEVELS } from "./missions";
import { FRESH, type Save } from "./quest";

const KEY = "oe.rue.save";
export const hasSave = (): boolean => localStorage.getItem(KEY) !== null;
export function readSave(): Save {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Save> | null, save = { ...FRESH, ...kept };
    const numbers = [save.coins, save.mission, save.hunt, save.potions, save.kills].every((n) => Number.isInteger(n) && n >= 0);
    return numbers && LEVELS.includes(save.level) && Array.isArray(save.owned) ? save : FRESH;
  } catch {
    return FRESH;
  }
}
export function keepSave(save: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* mémoire pleine ou interdite : on joue quand même */ }
}
