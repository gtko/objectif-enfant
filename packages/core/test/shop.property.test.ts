import { describe, it } from "vitest";
import fc from "fast-check";
import { cooldownMs, daysLeft, lockedUntil } from "../src/shop";

const time = fc.integer({ min: 0, max: 4_000_000_000_000 });
const days = fc.integer({ min: 0, max: 200 });

describe("propriétés de la limite d'achat", () => {
  it("le délai est entre 0 et 90 jours et ne diminue jamais quand la limite s'allonge", () => {
    fc.assert(
      fc.property(days, days, (a, b) => {
        const [short, long] = a <= b ? [a, b] : [b, a];
        return cooldownMs(short) >= 0 && cooldownMs(long) <= 90 * 86_400_000 && cooldownMs(short) <= cooldownMs(long);
      }),
    );
  });

  it("une récompense bloquée se libère dans le futur, au plus tard un délai complet après l'achat", () => {
    fc.assert(
      fc.property(time, days, fc.integer({ min: 0, max: 20_000_000_000 }), (bought, d, later) => {
        const now = bought + later;
        const until = lockedUntil(bought, d, now);
        return until === null ? later >= cooldownMs(d) : until > now && until === bought + cooldownMs(d);
      }),
    );
  });

  it("le nombre de jours restants couvre toujours l'attente, sans un jour de trop", () => {
    fc.assert(
      fc.property(time, fc.integer({ min: 1, max: 20_000_000_000 }), (now, wait) => {
        const left = daysLeft(now + wait, now);
        return Number.isInteger(left) && left * 86_400_000 >= wait && (left - 1) * 86_400_000 < wait;
      }),
    );
  });
});
