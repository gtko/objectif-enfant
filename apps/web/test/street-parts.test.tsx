import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AnimationClip, Bone, Group, Mesh, MeshBasicMaterial, Quaternion, QuaternionKeyframeTrack } from "three/webgpu";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LookPad, press, Stick } from "../src/ui/Pads";
import { pad, resetPad } from "../src/ui/scene/game";
import { castActor } from "../src/ui/street/actor";

vi.mock("../src/pages/Street", () => ({ Street: () => <p>La rue</p> }));
vi.mock("../src/App", () => ({ App: () => <p>L'application</p> }));
vi.mock("../src/ui/scene/Backdrop", () => ({ Backdrop: () => null }));

beforeEach(resetPad);
afterEach(() => { cleanup(); document.body.innerHTML = ""; window.history.replaceState(null, "", "/"); });

describe("commandes tactiles", () => {
  it("le pouce pousse la manette, le doigt tourne la caméra, le bouton fait sauter", () => {
    render(<><Stick /><LookPad /><button type="button" {...press("jump")}>Sauter</button></>);
    fireEvent.pointerDown(screen.getByTestId("stick"), { pointerId: 1, clientX: 0, clientY: -200 });
    expect(pad.y).toBeCloseTo(1);
    fireEvent.pointerUp(screen.getByTestId("stick"));
    expect(pad.y).toBe(0);
    fireEvent.pointerDown(screen.getByTestId("look"), { pointerId: 2, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(screen.getByTestId("look"), { pointerId: 2, clientX: 110, clientY: 10 });
    expect(pad.turn).toBeCloseTo(0.6);
    fireEvent.pointerDown(screen.getByRole("button"));
    expect(pad.jump).toBe(true);
  });
});

describe("personnage", () => {
  it("grossit la tête, teint la tenue et pas la peau, puis joue un mouvement", () => {
    const head = new Bone(), cloth = new Mesh(undefined, new MeshBasicMaterial({ name: "MI_Ranger" })), skin = new Mesh(undefined, new MeshBasicMaterial({ name: "MI_Superhero_Male" })), model = new Group().add(head, cloth, skin) as Group;
    head.name = "Head";
    const nod = new Quaternion().setFromAxisAngle({ x: 1, y: 0, z: 0 } as never, 1), clip = new AnimationClip("Idle_Loop", 1, [new QuaternionKeyframeTrack("Head.quaternion", [0, 1], [0, 0, 0, 1, ...nod.toArray()])]);
    const matter = vi.fn(() => new MeshBasicMaterial()), actor = castActor(model, [clip], matter, { size: 0.7, head: 1.4, cloth: 0x4a5ea8 }), moved = actor.root.getObjectByName("Head");
    expect(matter.mock.calls).toEqual([["MI_Ranger", { dye: 0x4a5ea8 }], ["MI_Superhero_Male", {}]]);
    actor.play("inconnu");
    actor.play("Idle_Loop");
    actor.play("Idle_Loop", 2);
    actor.update(0.25);
    expect(moved?.scale.x).toBeCloseTo(1.4);
    // Chacun commence le mouvement à un moment différent.
    expect(moved?.quaternion.x).toBeGreaterThan(0.01);
    actor.place(1, 2, 3, 0.5);
    expect(actor.root.position.toArray()).toEqual([1, 2, 3]);
    expect(head.scale.x).toBe(1);
  });
});

describe("adresse de la rue", () => {
  const open = async (path: string): Promise<void> => {
    window.history.replaceState(null, "", path);
    document.body.innerHTML = '<div id="root"></div>';
    vi.resetModules();
    await act(async () => { await import("../src/main"); });
  };
  it("/rue ouvre la rue témoin, sans connexion", async () => {
    await open("/rue/");
    expect(await screen.findByText("La rue")).toBeTruthy();
  });
  it("partout ailleurs, l'application habituelle", async () => {
    await open("/");
    expect(await screen.findByText("L'application")).toBeTruthy();
  });
});
