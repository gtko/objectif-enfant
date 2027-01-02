import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KidHill, pathShare, pipCount, Pips, Scenery, Trail, trailSpot } from "../src/ui/Trail";

afterEach(cleanup);
const zoe = { name: "Zoé", emoji: "i:av-unicorn", color: "#7c5cff", avatarUrl: null };
const pad = { emoji: "🎮", url: null };

describe("paysage et sentier", () => {
  it("le paysage est décoratif, rien pour les lecteurs d'écran", () => {
    const { container } = render(<Scenery />);
    expect(container.querySelector(".scenery")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("la part du chemin reste entre 0 et 100", () => {
    expect([pathShare(95, 150), pathShare(12, 10), pathShare(-2, 10), pathShare(3, 0)]).toEqual([63, 100, 0, 0]);
  });

  it("le sentier va du bas à gauche jusqu'à la récompense, sans revenir en arrière", () => {
    expect(trailSpot(0)).toEqual([84, 606]);
    expect(trailSpot(100)).toEqual([508, 98]);
    const heights = [0, 20, 40, 60, 80, 100].map((s) => trailSpot(s)[1]);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });

  it("les étapes atteintes portent une étoile ; l'enfant prend la place de la sienne", () => {
    const { container } = render(<Trail child={zoe} photo={null} share={63} end={pad} />);
    expect(container.querySelectorAll(".t-stone.on")).toHaveLength(5);
    expect(container.querySelectorAll(".t-stone:not(.on)")).toHaveLength(3);
    expect(container.querySelectorAll("image")).toHaveLength(2);
  });

  it("arrivé au bout, l'enfant s'arrête devant sa récompense ; photo et emoji s'affichent aussi", () => {
    const { container } = render(<Trail child={zoe} photo="/api/files/zoe" share={100} end={{ emoji: "🪁", url: null }} />);
    expect(container.querySelector(".t-photo")?.getAttribute("href")).toBe("/api/files/zoe");
    expect(container.querySelector("text")?.textContent).toBe("🪁");
    const [x, y] = trailSpot(88);
    expect((container.querySelector(".t-kid") as SVGElement).style.transform).toBe(`translate(${x}px, ${y}px)`);
  });

  it("un galet par point jusqu'à douze, sinon dix pour tout le compte", () => {
    expect([pipCount(10), pipCount(12), pipCount(50), pipCount(0)]).toEqual([10, 12, 10, 10]);
    const { container } = render(<Pips value={35} max={50} />);
    expect(container.querySelectorAll("i")).toHaveLength(10);
    expect(container.querySelectorAll("i.on")).toHaveLength(7);
  });

  it("la colline annonce les points, et rien en pause", () => {
    const { container, rerender } = render(<KidHill child={zoe} score={{ value: 7, max: 10 }}><h2>Zoé</h2></KidHill>);
    expect(screen.getByRole("img", { name: "7 sur 10" })).toBeTruthy();
    rerender(<KidHill child={zoe} score={null} />);
    expect(container.querySelector(".t-pips")).toBeNull();
  });
});
