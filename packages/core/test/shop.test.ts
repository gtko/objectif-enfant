import { describe, expect, it } from "vitest";
import { cooldownMs, daysLeft, lockedUntil, MAX_COOLDOWN_DAYS } from "../src/shop";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 10, 18, 0);

describe("cooldownMs", () => {
  it("convertit les jours en millisecondes", () => {
    expect(cooldownMs(1)).toBe(DAY);
    expect(cooldownMs(7)).toBe(7 * DAY);
  });
  it("vaut 0 sans limite ou pour une valeur négative, et plafonne à 90 jours", () => {
    expect(cooldownMs(0)).toBe(0);
    expect(cooldownMs(-3)).toBe(0);
    expect(MAX_COOLDOWN_DAYS).toBe(90);
    expect(cooldownMs(90)).toBe(90 * DAY);
    expect(cooldownMs(400)).toBe(90 * DAY);
  });
});

describe("lockedUntil", () => {
  it("ne bloque rien si la récompense n'a jamais été achetée ou n'a pas de limite", () => {
    expect(lockedUntil(null, 7, T0)).toBeNull();
    expect(lockedUntil(T0, 0, T0)).toBeNull();
    expect(lockedUntil(T0 - 5, 0, T0)).toBeNull();
  });
  it("bloque jusqu'à la fin du délai après le dernier achat", () => {
    expect(lockedUntil(T0, 7, T0)).toBe(T0 + 7 * DAY);
    expect(lockedUntil(T0, 7, T0 + 3 * DAY)).toBe(T0 + 7 * DAY);
    expect(lockedUntil(T0, 1, T0 + DAY - 1)).toBe(T0 + DAY);
  });
  it("libère la récompense pile à la fin du délai", () => {
    expect(lockedUntil(T0, 7, T0 + 7 * DAY)).toBeNull();
    expect(lockedUntil(T0, 7, T0 + 8 * DAY)).toBeNull();
    expect(lockedUntil(T0, 1, T0 + DAY)).toBeNull();
  });
});

describe("daysLeft", () => {
  it("arrondit au jour supérieur, avec au moins 1 jour", () => {
    expect(daysLeft(T0 + 7 * DAY, T0)).toBe(7);
    expect(daysLeft(T0 + 7 * DAY, T0 + 1)).toBe(7);
    expect(daysLeft(T0 + 7 * DAY, T0 + DAY)).toBe(6);
    expect(daysLeft(T0 + 7 * DAY, T0 + DAY + 1)).toBe(6);
    expect(daysLeft(T0 + 60_000, T0)).toBe(1);
    expect(daysLeft(T0, T0)).toBe(1);
    expect(daysLeft(T0 - DAY, T0)).toBe(1);
  });
});
