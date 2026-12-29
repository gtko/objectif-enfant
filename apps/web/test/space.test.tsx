import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KidPlanet, orbitShare, Planet, Sky } from "../src/ui/Space";

afterEach(cleanup);
const zoe = { name: "Zoé", emoji: "i:av-unicorn", color: "#7c5cff", avatarUrl: null };

describe("ciel et planètes", () => {
  it("le ciel est décoratif : étoiles et planètes, rien pour les lecteurs d'écran", () => {
    const { container } = render(<Sky />);
    expect(container.querySelector(".sky")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelectorAll(".sky-stars circle")).toHaveLength(110);
    expect(container.querySelectorAll(".planet")).toHaveLength(2);
  });

  it("l'anneau d'une planète passe derrière puis devant elle", () => {
    const { container } = render(<><Planet color="#ff9a4d" /><Planet color="#ff9a4d" ring /></>);
    expect(container.querySelectorAll(".planet-ring")).toHaveLength(2);
    expect(container.querySelectorAll(".planet-ring.back")).toHaveLength(1);
  });

  it("la part d'orbite reste entre 0 et 100", () => {
    expect([orbitShare(7, 10), orbitShare(12, 10), orbitShare(-2, 10), orbitShare(3, 0)]).toEqual([70, 100, 0, 0]);
  });

  it("l'orbite suit les points, vide à zéro et absente en pause", () => {
    const { container, rerender } = render(<KidPlanet child={zoe} score={{ value: 7, max: 10 }} size={200}><b>7</b></KidPlanet>);
    expect(screen.getByRole("img", { name: "7 sur 10" })).toBeTruthy();
    expect(container.querySelector(".orbit-done")?.getAttribute("stroke-dasharray")).toBe("70 100");
    rerender(<KidPlanet child={zoe} score={{ value: 0, max: 10 }} size={200} />);
    expect(container.querySelector(".orbit-done")).toBeNull();
    rerender(<KidPlanet child={zoe} score={null} size={200} />);
    expect(container.querySelector(".orbit-track")).toBeNull();
    expect(container.querySelector(".orbit")?.getAttribute("aria-label")).toBe("Zoé");
  });
});
