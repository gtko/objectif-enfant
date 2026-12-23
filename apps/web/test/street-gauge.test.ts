import { describe, expect, it } from "vitest";
import { Gauge, nextTier, readingOf } from "../src/ui/street/gauge";

describe("fluidité de la rue", () => {
  it("rend la moyenne et les pires moments", () => {
    const { fps, worst } = readingOf([...Array<number>(19).fill(20), 100]);
    expect(fps).toBeCloseTo(1000 / 24);
    expect(worst).toBeCloseTo(10);
    expect(readingOf([])).toEqual({ fps: 0, worst: 0 });
  });
  it("baisse d'un cran sous l'objectif, jamais plus bas que « low »", () => {
    expect(nextTier("high", { fps: 25, worst: 10 })).toBe("medium");
    expect(nextTier("low", { fps: 12, worst: 5 })).toBe("low");
    expect(nextTier("high", { fps: 58, worst: 40 })).toBe("high");
  });
  it("ignore les images de chargement, puis mesure toutes les deux secondes", () => {
    const gauge = new Gauge(2);
    expect(gauge.push(900)).toBeNull();
    expect(gauge.push(900)).toBeNull();
    expect(gauge.push(1000)).toBeNull();
    expect(gauge.push(1000)?.fps).toBeCloseTo(1);
    gauge.reset(1);
    expect(gauge.push(5000)).toBeNull();
    expect(gauge.push(2000)?.fps).toBeCloseTo(0.5);
  });
});
