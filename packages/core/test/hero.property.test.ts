import { describe, it } from "vitest";
import fc from "fast-check";
import { feedHero, heroAt, heroStage, heroStrength, monsterAt, newHero, skillDamage, sleepHero, wakeHero, winFight, type HeroState } from "../src/hero";
import { levelFor } from "../src/levels";

const xp = fc.integer({ min: 0, max: 20_000 });
const step = fc.record({ action: fc.constantFrom("feed", "sleep", "wake", "fight"), wait: fc.integer({ min: 0, max: 3 * 86_400_000 }) });

function play(state: HeroState, action: string, at: { now: number; xp: number }): HeroState {
  const done =
    action === "feed" ? feedHero(state, at.now)
    : action === "sleep" ? sleepHero(state, at.now)
    : action === "wake" ? wakeHero(state, at.now)
    : winFight(state, { rank: state.victories, ...at });
  return done.ok ? done.state : heroAt(state, at.now);
}

describe("propriétés du héros", () => {
  it("quoi que fasse l'enfant, les jauges restent entre 0 et 100 et les victoires ne baissent jamais", () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 40 }), xp, (steps, points) => {
        let state = newHero(0);
        let now = 0;
        return steps.every(({ action, wait }) => {
          now += wait;
          const next = play(state, action, { now, xp: points });
          const ok = next.victories >= state.victories && [next.fullness, next.energy].every((g) => g >= 0 && g <= 100);
          state = next;
          return ok;
        });
      }),
    );
  });

  it("gagner des points ne rend jamais plus faible", () => {
    fc.assert(fc.property(xp, xp, (a, more) =>
      heroStrength(a + more) >= heroStrength(a) && skillDamage(a + more) >= skillDamage(a) && heroStage(levelFor(a + more).level) >= heroStage(levelFor(a).level)));
  });

  it("un monstre accessible se bat en 30 coups au plus", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 3000 }), xp, (rank, more) => {
      const m = monsterAt(rank);
      return m.hp <= heroStrength(m.needXp + more) * 30;
    }));
  });
});
