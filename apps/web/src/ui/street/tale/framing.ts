/** Places et cadrages repris d'une cinématique à l'autre, autour du repère de la scène. Des données seulement. */
import type { Shot } from "./scenes";

/** Deux adultes et un enfant devant la Flamme ou le puits d'une ville. */
export const SEATS = { left: [-1.9, 2.6], right: [2.3, 2.4], child: [-3.4, 3.8] } as const;
type Framing = Pick<Shot, "from" | "to">;
/** Gros plan sur chacune de ces places. */
export const ON_LEFT: Framing = { from: [-0.4, 1.6, 0.8, -1.9, 1.5, 2.6], to: [-0.7, 1.6, 1.1, -1.9, 1.5, 2.6] };
export const ON_RIGHT: Framing = { from: [0.9, 1.6, 0.8, 2.3, 1.45, 2.4], to: [1.2, 1.6, 1.1, 2.3, 1.45, 2.4] };
export const ON_CHILD: Framing = { from: [-1.2, 1.1, 4.6, -3.4, 0.95, 3.8], to: [-1.5, 1.1, 4.4, -3.4, 0.95, 3.8] };
/** La grande Flamme qui se rallume, puis la terrasse du roi oublié, tout en haut de la montagne. */
export const ON_FLAME: Framing = { from: [-4, 1.4, 6.4, 0, 2.4, 0], to: [-6, 2.6, 9, 0, 2.8, 0] };
export const ON_KING: Framing & Pick<Shot, "at" | "fx"> = { at: [-32, -258], from: [4.5, 3.6, -7.5, 0, 2.4, 0], to: [2.2, 3.2, -5.6, 0, 1.4, 6], fx: "roi" };
