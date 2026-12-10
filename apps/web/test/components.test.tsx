import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import confetti from "canvas-confetti";
import {
  Art, Avatar, Bar, buzz, celebrate, chime, Coin, ColorPicker, COLORS, EmojiPicker, EmptyState, FALLBACK_EMOJIS, IconPicker, Mascot, Modal, Ring, Toast,
  useToast,
} from "../src/ui/components";
import { ART_SRC, AVATAR_KEYS, BEHAVIOR_KEYS, REWARD_KEYS, pastel } from "../src/ui/art";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

afterEach(cleanup);

const imgs = (c: HTMLElement) => [...c.querySelectorAll("img")];

describe("<Art>", () => {
  it("affiche l'illustration, décorative par défaut, avec taille et chargement différé", () => {
    const { container } = render(<Art value="i:rw-pizza" size={48} />);
    const img = imgs(container)[0] as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(ART_SRC["rw-pizza"]);
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("width")).toBe("48");
    expect(img.getAttribute("height")).toBe("48");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.className).toBe("art");
  });

  it("donne un alt quand on demande un libellé", () => {
    render(<Art value="🦊" label />);
    expect(screen.getByRole("img", { name: "Renard" })).toBeTruthy();
    cleanup();
    render(<Art value="i:coin" label="Ta cagnotte" className="big" />);
    const img = screen.getByRole("img", { name: "Ta cagnotte" });
    expect(img.className).toBe("art big");
  });

  it("retombe sur l'emoji, masqué aux lecteurs d'écran s'il est décoratif", () => {
    const { container } = render(<Art value="🐵" size={30} />);
    const span = container.querySelector("span.art-emoji") as HTMLElement;
    expect(span.textContent).toBe("🐵");
    expect(span.getAttribute("aria-hidden")).toBe("true");
    cleanup();
    render(<Art value="🐵" label />);
    expect(screen.getByRole("img", { name: "🐵" }).textContent).toBe("🐵");
  });

  it("n'affiche jamais une clé inconnue", () => {
    const { container } = render(<Art value="i:inconnu" />);
    expect(container.textContent).toBe("⭐");
    expect(container.textContent).not.toContain("i:");
  });
});

describe("<Avatar>", () => {
  it("illustre l'animal sur un fond pastel tiré de la couleur", () => {
    render(<Avatar child={{ name: "Théo", emoji: "i:av-dino", color: "#22C79A", avatarUrl: null }} size={72} />);
    const box = screen.getByRole("img", { name: "Théo" });
    expect(box.className).toBe("avatar");
    expect(box.style.width).toBe("72px");
    expect(box.style.background).toBe(pastel("#22C79A").toLowerCase());
    expect((box.querySelector("img") as HTMLImageElement).getAttribute("src")).toBe(ART_SRC["av-dino"]);
  });

  it("garde la photo quand l'enfant en a une", () => {
    render(<Avatar child={{ name: "Emma", emoji: "🦊", color: "#ff7ab6", avatarUrl: "/media/emma.jpg" }} />);
    const box = screen.getByRole("img", { name: "Emma" });
    expect((box.querySelector("img") as HTMLImageElement).getAttribute("src")).toContain("/media/emma.jpg");
    expect(box.style.background).toBe("#ff7ab6");
  });

  it("garde un ancien emoji sans illustration", () => {
    render(<Avatar child={{ name: "Léo", emoji: "🐵", color: "#7c5cff", avatarUrl: null }} />);
    expect(screen.getByRole("img", { name: "Léo" }).textContent).toBe("🐵");
  });
});

describe("<Mascot>, <Coin>, <EmptyState>", () => {
  it("affiche Pépite dans la pose demandée, la bulle n'est pas un titre", () => {
    const { container } = render(<Mascot pose="cheer" bubble="Bravo !" size={90} />);
    expect(imgs(container)[0]?.getAttribute("src")).toBe(ART_SRC["mascot-cheer"]);
    expect(imgs(container)[0]?.getAttribute("width")).toBe("90");
    const bubble = screen.getByText("Bravo !");
    expect(bubble.tagName).toBe("P");
    expect(container.querySelector("h1,h2,h3,h4,h5,h6")).toBeNull();
  });

  it("salue par défaut, sans bulle", () => {
    const { container } = render(<Mascot />);
    expect(imgs(container)[0]?.getAttribute("src")).toBe(ART_SRC["mascot-wave"]);
    expect(container.querySelector(".bubble")).toBeNull();
  });

  it("pièce seule ou pastille avec montant", () => {
    const { container } = render(<Coin size={20} />);
    expect(imgs(container)[0]?.getAttribute("src")).toBe(ART_SRC.coin);
    cleanup();
    const pill = render(<Coin value={160} />).container;
    expect(pill.querySelector(".coin")?.textContent).toBe("160");
  });

  it("état vide : mascotte, titre, texte et action", () => {
    const run = vi.fn();
    const { container } = render(<EmptyState pose="sleep" title="Aucun enfant" text="Ajoute ton premier enfant." action={{ label: "Ajouter un enfant", onClick: run }} />);
    expect(imgs(container)[0]?.getAttribute("src")).toBe(ART_SRC["mascot-sleep"]);
    expect(screen.getByRole("heading", { name: "Aucun enfant" })).toBeTruthy();
    expect(screen.getByText("Ajoute ton premier enfant.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un enfant" }));
    expect(run).toHaveBeenCalledOnce();
  });

  it("état vide minimal, pose « réfléchit » par défaut", () => {
    const { container } = render(<EmptyState title="Rien ici" />);
    expect(imgs(container)[0]?.getAttribute("src")).toBe(ART_SRC["mascot-think"]);
    expect(container.querySelector("p, button")).toBeNull();
  });
});

describe("<IconPicker>", () => {
  it("propose les illustrations puis les emojis de repli, et renvoie i:<clé>", () => {
    const onChange = vi.fn();
    render(<IconPicker value="" onChange={onChange} kind="avatar" />);
    expect(screen.getAllByRole("button")).toHaveLength(AVATAR_KEYS.length + FALLBACK_EMOJIS.length);
    fireEvent.click(screen.getByRole("button", { name: "Licorne" }));
    expect(onChange).toHaveBeenCalledWith("i:av-unicorn");
    fireEvent.click(screen.getByRole("button", { name: "🐵" }));
    expect(onChange).toHaveBeenLastCalledWith("🐵");
  });

  it("met en avant la valeur courante, y compris un ancien emoji", () => {
    const { rerender } = render(<IconPicker value="🦊" onChange={() => undefined} kind="avatar" />);
    expect(screen.getByRole("button", { name: "Renard" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Renard" }).className).toBe("on");
    rerender(<IconPicker value="🐝" onChange={() => undefined} kind="avatar" />);
    expect(screen.getByRole("button", { name: "🐝" }).className).toBe("on");
    expect(screen.getByRole("button", { name: "Renard" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("filtre par famille ; EmojiPicker reste un alias qui montre tout", () => {
    render(<IconPicker value="i:rw-cake" onChange={() => undefined} kind="reward" />);
    expect(screen.getAllByRole("button").length).toBe(REWARD_KEYS.length + FALLBACK_EMOJIS.length);
    expect(screen.getByRole("button", { name: "Gâteau" }).className).toBe("on");
    cleanup();
    render(<IconPicker value="" onChange={() => undefined} kind="behavior" />);
    expect(screen.getAllByRole("button").length).toBe(BEHAVIOR_KEYS.length + FALLBACK_EMOJIS.length);
    cleanup();
    render(<EmojiPicker value="" onChange={() => undefined} />);
    expect(screen.getAllByRole("button").length).toBe(AVATAR_KEYS.length + REWARD_KEYS.length + BEHAVIOR_KEYS.length + FALLBACK_EMOJIS.length);
    expect(FALLBACK_EMOJIS).not.toContain("🦊");
  });
});

describe("composants existants restylés", () => {
  it("Ring et Bar", () => {
    const { container } = render(<><Ring value={42} max={50} /><Bar value={30} max={60} /><Bar value={1} max={0} /></>);
    expect(container.querySelector(".big")?.textContent).toBe("42");
    expect(screen.getByText("sur 50")).toBeTruthy();
    expect(container.querySelectorAll("circle")[1]?.getAttribute("stroke")).toBe("#6C4DF6");
    const bars = container.querySelectorAll<HTMLElement>(".bar > span");
    expect(bars[0]?.style.width).toBe("50%");
    expect(bars[1]?.style.width).toBe("0%");
  });

  it("Modal se ferme par le bouton, le fond et Échap", () => {
    const onClose = vi.fn();
    render(<Modal title="Nouvel enfant" onClose={onClose}><p>contenu</p></Modal>);
    expect(screen.getByRole("dialog", { name: "Nouvel enfant" })).toBeTruthy();
    fireEvent.click(screen.getByText("contenu"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("Toast avec action puis disparition", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const onDone = vi.fn();
    render(<Toast msg={{ text: "+1 point", action: { label: "Annuler", run } }} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(run).toHaveBeenCalledOnce();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onDone).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("useToast et ColorPicker", () => {
    const { result } = renderHook(() => useToast());
    act(() => result.current.show("Salut"));
    expect(result.current.msg).toEqual({ text: "Salut" });
    act(() => result.current.clear());
    expect(result.current.msg).toBeNull();
    const onChange = vi.fn();
    render(<ColorPicker value={COLORS[0] as string} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: COLORS[1] as string }));
    expect(onChange).toHaveBeenCalledWith(COLORS[1]);
  });
});

describe("célébration", () => {
  it("lance des confettis aux couleurs de Pépite et fait vibrer si possible", () => {
    celebrate();
    expect(vi.mocked(confetti)).toHaveBeenCalledWith(expect.objectContaining({ colors: expect.arrayContaining(["#FFC233", "#FF6B57"]) }));
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    buzz(12);
    expect(vibrate).toHaveBeenCalledWith(12);
  });

  it("fait tinter deux notes quand l'appareil a du son, et reste muet sinon", () => {
    expect(() => chime()).not.toThrow();
    const node = () => ({ connect: vi.fn((next: unknown) => next), start: vi.fn(), stop: vi.fn(), type: "", frequency: { setValueAtTime: vi.fn() }, gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() } });
    const oscillators: ReturnType<typeof node>[] = [];
    class FakeAudio {
      currentTime = 2;
      destination = {};
      createOscillator() { const o = node(); oscillators.push(o); return o; }
      createGain() { return node(); }
    }
    vi.stubGlobal("AudioContext", FakeAudio);
    chime();
    expect(oscillators.map((o) => o.frequency.setValueAtTime.mock.calls[0])).toEqual([[988, 2], [1319, 2.09]]);
    expect(oscillators.every((o) => o.start.mock.calls.length === 1 && o.stop.mock.calls.length === 1)).toBe(true);
    vi.stubGlobal("AudioContext", class { constructor() { throw new Error("bloqué"); } });
    expect(() => chime()).not.toThrow();
    vi.unstubAllGlobals();
  });
});
