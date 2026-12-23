/**
 * @spec Cagnotte — test de conformité du cœur au modèle TLA+ spec/cagnotte/Cagnotte.tla.
 * fast-check tire des suites d'actions du modèle (Penalty, Bonus, Settle, Reopen, NewWeek, Buy) ; on les rejoue sur les vraies
 * fonctions du cœur (applyDelta, weekScore, settleWeek, canBuy) et on vérifie après chaque pas les invariants du .cfg :
 * TypeOK, WalletNeverNegative, SettledAtMostOnce, Conservation, WeeklyCap.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyDelta, canBuy, canTakeBack, settleWeek, weekScore } from "../src/points";

type Action = { kind: "penalty" | "bonus"; points: number } | { kind: "settle" } | { kind: "reopen" } | { kind: "newWeek" } | { kind: "buy"; price: number };

interface State {
  week: number;
  deltas: number[];
  settled: number;
  wallet: number;
  credited: number;
  spent: number;
}

const action: fc.Arbitrary<Action> = fc.oneof(
  fc.record({ kind: fc.constant("penalty" as const), points: fc.integer({ min: 1, max: 60 }) }),
  fc.record({ kind: fc.constant("bonus" as const), points: fc.integer({ min: 1, max: 60 }) }),
  fc.constant({ kind: "settle" as const }),
  fc.constant({ kind: "reopen" as const }),
  fc.constant({ kind: "newWeek" as const }),
  fc.record({ kind: fc.constant("buy" as const), price: fc.integer({ min: -5, max: 300 }) }),
);

/** Une action du modèle appliquée avec le code réel ; une action non activée (garde fausse) ne change rien. */
function step(s: State, a: Action, max: number): State {
  const open = s.settled < s.week;
  const budget = { base: max, max };
  switch (a.kind) {
    case "penalty":
    case "bonus": {
      if (!open) return s;
      const delta = applyDelta(weekScore(budget, s.deltas), a.kind === "penalty" ? -a.points : a.points, max);
      return { ...s, deltas: [...s.deltas, delta] };
    }
    case "settle": {
      if (!open) return s; // clôture idempotente
      const { earned, wallet } = settleWeek({ ...budget, wallet: s.wallet }, s.deltas);
      return { ...s, settled: s.week, wallet, credited: s.credited + earned };
    }
    case "reopen": {
      const earned = weekScore(budget, s.deltas);
      if (open || !canTakeBack(s.wallet, earned)) return s;
      return { ...s, settled: s.week - 1, wallet: s.wallet - earned, credited: s.credited - earned };
    }
    case "newWeek":
      return open ? s : { ...s, week: s.week + 1, deltas: [] };
    case "buy":
      return canBuy(s.wallet, a.price) ? { ...s, wallet: s.wallet - a.price, spent: s.spent + a.price } : s;
  }
}

function invariants(s: State, max: number): void {
  const score = weekScore({ base: max, max }, s.deltas);
  expect(score >= 0 && score <= max).toBe(true); // TypeOK (points ∈ 0..Max)
  expect(s.wallet).toBeGreaterThanOrEqual(0); // WalletNeverNegative
  expect([s.week - 1, s.week]).toContain(s.settled); // SettledAtMostOnce
  expect(s.wallet).toBe(s.credited - s.spent); // Conservation
  expect(s.credited).toBeLessThanOrEqual(max * s.settled); // WeeklyCap
}

describe("conformité au modèle Cagnotte", () => {
  it("les invariants TLA+ tiennent sur le vrai code, pour toute suite d'actions", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.array(action, { size: "max", maxLength: 200 }), (max, actions) => {
        let s: State = { week: 1, deltas: [], settled: 0, wallet: 0, credited: 0, spent: 0 };
        invariants(s, max);
        for (const a of actions) {
          s = step(s, a, max);
          invariants(s, max);
        }
      }),
    );
  });
});
