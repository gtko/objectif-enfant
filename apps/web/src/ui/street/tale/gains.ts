/** Ce que rapporte une bête, une plante ou un poisson : écus, sac, album, expérience, et l'avancement de tout ce qui l'attendait. Règles pures. */
import { type Beast, spoils } from "../bestiaire/rules";
import { speciesOf } from "../bestiaire/species";
import { noteBeast } from "../late/book";
import { TREASURE } from "../late/golden";
import type { Save } from "../quest";
import { addTo, noteIn, spaceOf } from "../recolte/bag";
import { fishOf, resourceOf } from "../recolte/catalogue";
import { XP } from "./ranks";
import { achieve } from "./story";

export const isFull = (save: Save): boolean => spaceOf(save.bag) === 0;
/** Même sac plein, la récolte compte pour la quête. */
export const reap = (save: Save, id: string, got: number): Save => achieve({ ...save, bag: addTo(save.bag, id, got), album: noteIn(save.album, id), xp: save.xp + XP.plant * (resourceOf(id)?.level ?? 0) }, { do: "gather", id, count: got });
export const land = (save: Save, { fish, cm }: { fish: string; cm: number }): Save => achieve({ ...save, bag: addTo(save.bag, fish), album: noteIn(save.album, fish, cm), xp: save.xp + XP.fish * (fishOf(fish)?.level ?? 0) }, { do: "fish", count: 1 });
export function defeat(save: Save, beast: Beast, seed: number): Save {
  const { coins, loots } = spoils(beast, seed), kept = loots.reduce<Record<string, number>>((all, id) => ({ ...all, [id]: (all[id] ?? 0) + 1 }), { ...save.loots });
  const won: Save = { ...save, coins: save.coins + coins + save.picks.purse + (beast.gold ? TREASURE : 0), golds: beast.gold ? noteBeast(save.golds, beast.id) : save.golds, loots: kept, beaten: noteBeast(save.beaten, beast.id), xp: save.xp + (beast.boss ? XP.boss : XP.beast) * speciesOf(beast.id).level };
  return beast.boss ? won : achieve(won, { do: "beat", id: beast.id, count: 1 });
}
