import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BONUS_POINTS, BonusPoints, cappedText } from "../src/pages/BonusPoints";

afterEach(cleanup);

describe("cappedText", () => {
  it("n'ajoute une précision que si une bonne action a été rognée par le plafond", () => {
    expect(cappedText(5, { kind: "bonus", delta: 2 })).toBe(" (plafond atteint, 5 demandés)");
    expect(cappedText(5, { kind: "bonus", delta: 5 })).toBe("");
    expect(cappedText(1, { kind: "penalty", delta: 0 })).toBe("");
  });
});

describe("<BonusPoints>", () => {
  it("envoie le montant touché, en un appui", () => {
    const onPick = vi.fn();
    render(<BonusPoints label="Mettre la table" disabled={false} onPick={onPick} />);
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(BONUS_POINTS.map((n) => `+${n}`));
    fireEvent.click(screen.getByRole("button", { name: "Mettre la table : +2 points" }));
    expect(onPick.mock.calls).toEqual([[2]]);
  });

  it("ne répète pas le montant de la tuile et se bloque avec elle", () => {
    render(<BonusPoints label="Lire" except={2} disabled onPick={vi.fn()} />);
    const buttons = screen.getAllByRole("button") as HTMLButtonElement[];
    expect(buttons.map((b) => [b.textContent, b.disabled])).toEqual([["+1", true], ["+3", true], ["+5", true]]);
  });
});
