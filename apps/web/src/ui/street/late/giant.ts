/** Le géant de la semaine : un ancien chef revient, plus fort, et change tous les lundis. Le même pour toute la famille au même chapitre. Règles pures. */
import { type Arena, type Beast, spawnBoss } from "../bestiaire/rules";
import { type Boss, bossOf } from "../bestiaire/species";
import type { Save } from "../quest";
import { type Place, QUESTS } from "../tale/chapters";
import { levelOf } from "../tale/ranks";

const DAY = 86_400_000;
/** Numéro de la semaine ; il change dans la nuit de dimanche à lundi. */
export const weekOf = (now: number): number => Math.floor((now / DAY + 3) / 7);
export interface Giant { boss: Boss; place: Place }
/** Chefs de l'histoire déjà battus, chacun dans son repaire. */
const beatenBosses = ({ tale }: Pick<Save, "tale">): Giant[] => QUESTS.slice(0, tale).flatMap((quest) => quest.steps).flatMap((step) => { const boss = step.do === "boss" ? bossOf(step.id) : undefined; return boss && step.do === "boss" ? [{ boss, place: step.place }] : []; });
/** Celui de cette semaine ; `null` s'il est déjà battu, ou si l'on n'a encore vaincu aucun chef. */
export function giantOf(save: Pick<Save, "tale" | "giant">, week = weekOf(Date.now())): Giant | null {
  const list = beatenBosses(save);
  return save.giant >= week ? null : list[week % Math.max(1, list.length)] ?? null;
}
export const stalks = (save: Save): Giant | null => (save.track === "giant" ? giantOf(save) : null);
export const giantLife = (save: Save, boss: Boss): number => boss.hp + 12 * levelOf(save.xp);
export function spawnGiant(save: Save, { boss }: Giant, arena: Arena): Beast {
  const most = giantLife(save, boss);
  return { ...spawnBoss(arena, boss), hp: most, most };
}
export const REWARD = { coins: 60, dust: 3, xp: 100 } as const;
/** La récompense, une fois par semaine ; la boussole revient aux livraisons. */
export const slain = (save: Save, week = weekOf(Date.now())): Save => ({ ...save, giant: week, track: "mission", coins: save.coins + REWARD.coins, dust: save.dust + REWARD.dust, xp: save.xp + REWARD.xp });
