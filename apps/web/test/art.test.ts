import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { EMOJIS } from "../src/ui/components";
import {
  ART_KEYS, ART_LABELS, ART_SRC, AVATAR_KEYS, BEHAVIOR_KEYS, FALLBACK_EMOJI, LEGACY, MASCOT_KEYS, REWARD_KEYS,
  artKey, artLabel, artValue, pastel, resolveArt,
} from "../src/ui/art";

const ART_DIR = fileURLToPath(new URL("../src/assets/art/", import.meta.url));
const FILES = readdirSync(ART_DIR).filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5));

/** Emojis du contenu de départ (apps/api/src/platform/seed.ts) et de ceux que le serveur génère. */
const SEED_EMOJIS = ["📱", "🙊", "🥊", "🙉", "🧦", "🧹", "📚", "💛", "💎", "⛏️", "🦙", "🕹️", "🎮", "🍿", "🍕"];
const SERVER_EMOJIS: Record<string, string> = { "🪙": "coin", "🌟": "bh-star", "⭐": "bh-star", "🎁": "rw-gift", "🦊": "av-fox" };

describe("illustrations", () => {
  it("chaque clé tient dans le champ emoji du serveur (16 caractères avec le préfixe i:)", () => {
    for (const k of ART_KEYS) expect(artValue(k).length, k).toBeLessThanOrEqual(16);
  });

  it("chaque clé a son asset, et chaque asset a sa clé et son libellé", () => {
    for (const k of ART_KEYS) expect(ART_SRC[k], k).toBeTruthy();
    expect([...FILES].sort()).toEqual([...ART_KEYS].sort());
    expect(Object.keys(ART_SRC).sort()).toEqual([...FILES].sort());
    expect(FILES).toHaveLength(61);
  });

  it("répartit les clés par famille pour les sélecteurs", () => {
    expect(AVATAR_KEYS).toHaveLength(18);
    expect(REWARD_KEYS).toHaveLength(14);
    expect(BEHAVIOR_KEYS).toHaveLength(14);
    expect(MASCOT_KEYS).toHaveLength(7);
    expect(AVATAR_KEYS[0]).toBe("av-fox");
    expect(REWARD_KEYS.every((k) => k.startsWith("rw-"))).toBe(true);
    expect(BEHAVIOR_KEYS.every((k) => k.startsWith("bh-"))).toBe(true);
  });

  it("LEGACY ne pointe que vers des clés existantes", () => {
    for (const [emoji, key] of Object.entries(LEGACY)) expect(ART_SRC[key], `${emoji} → ${key}`).toBeTruthy();
  });

  it("couvre le contenu de départ, les emojis du serveur et la plupart de l'ancien sélecteur", () => {
    for (const e of SEED_EMOJIS) expect(artKey(e), e).not.toBeNull();
    for (const [e, k] of Object.entries(SERVER_EMOJIS)) expect(artKey(e)).toBe(k);
    for (const e of ["🏆", "↩️", "😬"]) expect(artKey(e), e).not.toBeNull();
    const mapped = EMOJIS.filter((e) => artKey(e) !== null);
    expect(mapped.length).toBeGreaterThanOrEqual(38);
  });

  it("ignore le sélecteur de variante U+FE0F", () => {
    expect(artKey("🕹")).toBe("rw-controller");
    expect(artKey("↩")).toBe("coin");
    expect(artKey("❤")).toBe("bh-heart");
  });

  it("résout i:<clé> en image et l'emoji inconnu tel quel", () => {
    expect(resolveArt("i:av-dino")).toEqual({ src: ART_SRC["av-dino"], key: "av-dino" });
    expect(resolveArt("🍕")).toEqual({ src: ART_SRC["rw-pizza"], key: "rw-pizza" });
    expect(resolveArt("🐵")).toEqual({ emoji: "🐵" });
  });

  it("retombe sur ⭐ pour une clé inconnue ou vide : jamais « i:… » affiché", () => {
    expect(FALLBACK_EMOJI).toBe("⭐");
    expect(resolveArt("i:licorne-volante")).toEqual({ emoji: "⭐" });
    expect(resolveArt("i:")).toEqual({ emoji: "⭐" });
    expect(resolveArt("")).toEqual({ emoji: "⭐" });
    expect(resolveArt(null)).toEqual({ emoji: "⭐" });
    expect(resolveArt(undefined)).toEqual({ emoji: "⭐" });
    expect(artLabel("i:nimporte-quoi")).toBe("⭐");
    expect(artLabel("i:toString")).toBe("⭐");
  });

  it("donne un libellé lisible pour les textes et les alt", () => {
    expect(artLabel("i:av-fox")).toBe("Renard");
    expect(artLabel("🧹")).toBe(ART_LABELS["bh-broom"]);
    expect(artLabel("🐵")).toBe("🐵");
    expect(artLabel(null)).toBe("⭐");
    for (const k of ART_KEYS) expect(artLabel(artValue(k)).startsWith("i:")).toBe(false);
  });

  it("tire un fond pastel de la couleur de l'enfant", () => {
    expect(pastel("#000000")).toBe("#d1d1d1");
    expect(pastel("#ffffff")).toBe("#ffffff");
    expect(pastel("#FF6B57", 0)).toBe("#ff6b57");
    expect(pastel("2ed3a0", 1)).toBe("#ffffff");
    expect(pastel("rouge")).toBe("#F1ECFF");
  });
});
