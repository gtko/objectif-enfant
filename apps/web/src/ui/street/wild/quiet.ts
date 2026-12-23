/** Les premières secondes : les bêtes, les récoltes et la monture ne sont pas encore arrivées. */
import type { Cast } from "../roster";

export const QUIET: Pick<Cast, "pack" | "harvest" | "angler" | "fox" | "mount" | "life"> = {
  pack: { beasts: [], guards: null, summon: () => undefined, step: (hero) => ({ hurt: false, at: hero.at }), hit: () => [], resting: () => false, hide: () => undefined },
  harvest: { step: () => null, resting: () => false, cut: () => null },
  angler: { show: () => undefined },
  fox: { step: () => undefined },
  mount: { carry: () => 0 },
  life: { step: () => false },
};
