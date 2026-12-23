import { type BufferGeometry, Group, type Mesh, MeshBasicMaterial } from "three/webgpu";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FRESH, type Save } from "../src/ui/street/quest";
import { RESOURCES } from "../src/ui/street/recolte/catalogue";
import { choreNow, meet } from "../src/ui/street/tale/story";
import { castTool } from "../src/ui/street/tools/shapes";
import { ToolHint } from "../src/ui/street/tools/ToolHint";
import { lend, missingFor, toolFor, toolsIn } from "../src/ui/street/tools/tools";

const errand: Save = { ...FRESH, tale: 99, track: "mission" };

describe("les outils de récolte", () => {
  it("couper, creuser et abattre demandent chacun leur outil ; cueillir se fait à la main", () => {
    expect(["ble", "bois", "fer", "marguerite", "inconnu"].map(toolFor)).toEqual(["serpe", "hache", "pioche", null, null]);
    expect(RESOURCES.filter(({ id }) => missingFor(FRESH, id)).length).toBeGreaterThan(8);
    expect(missingFor({ ...FRESH, tools: ["serpe"] }, "ble")).toBeNull();
  });
  it("Aldric prête ce qu'il faut pour le travail en cours, et tout ce qui est de son niveau", () => {
    const need: Save = { ...errand, step: "need" };
    expect(choreNow(need)).toMatchObject({ do: "gather", id: "ble" });
    const turn = meet(need, "smith");
    expect(turn.save.tools).toEqual(["serpe", "hache"]);
    expect(turn.line).toMatchObject({ who: "smith", teller: "conteur", voice: "outil-serpe" });
    expect(meet(turn.save, "smith").line?.voice).toBe("smith-hello");
  });
  it("il prête aussi ses outils à qui vient dire bonjour, sans couper la parole à l'histoire", () => {
    expect(meet(errand, "smith").save.tools).toEqual(["serpe", "hache"]);
    expect(meet({ ...errand, step: "ask", mission: 2 }, "smith").line?.voice).toBe("m3-ask");
    expect(lend(errand, "baker", "serpe")).toBeNull();
    expect(lend(errand, "berta", "pioche")?.save.tools).toEqual(["serpe", "hache", "pioche"]);
  });
  it("une partie commencée avant les outils garde ce qu'elle savait faire", () => {
    expect(toolsIn(undefined, {}, 0)).toEqual([]);
    expect(toolsIn(undefined, { fer: 1 }, 0)).toEqual(["serpe", "hache", "pioche"]);
    expect(toolsIn(["pioche", "baguette"], { ble: 1 }, 0)).toEqual(["pioche"]);
  });
  it("les outils ont un manche et une lame qui s'affine jusqu'à la pointe", () => {
    const wide = (id: "serpe" | "pioche"): number[] => castTool(id, new Group(), () => new MeshBasicMaterial()).children.map((o) => { const shape = (o as Mesh).geometry as BufferGeometry; shape.computeBoundingBox(); return shape.boundingBox ? shape.boundingBox.max.x - shape.boundingBox.min.x : 0; });
    expect(wide("serpe")).toHaveLength(3);
    expect(wide("serpe")[2]).toBeGreaterThan(0.3);
    expect(wide("pioche")[2]).toBeGreaterThan(0.5);
  });
  it("devant un arbre sans hache, un message dit quoi chercher et où", () => {
    render(<ToolHint tool="hache" />);
    expect(screen.getByRole("status").textContent).toBe("Il te faut une hache.Demande à la forge !");
  });
});
