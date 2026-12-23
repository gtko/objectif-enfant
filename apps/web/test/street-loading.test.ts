import { gzipSync } from "node:zlib";
import { Group, Mesh, type MeshStandardNodeMaterial, Texture } from "three/webgpu";
import { uniform, vec2 } from "three/tsl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readPack } from "../src/data/pack";
import { openBar } from "../src/ui/street/bar";
import { ratioOf } from "../src/ui/street/gauge";
import { matterOf } from "../src/ui/street/matter";
import { BAND, farMask, nearMask } from "../src/ui/street/region/mist";
import { openReveal } from "../src/ui/street/reveal";
import { QUIET } from "../src/ui/street/wild/quiet";
import { DEPART } from "../src/ui/street/hero";

afterEach(() => vi.unstubAllGlobals());

describe("lire un décor", () => {
  const serve = (body: Uint8Array | null): void => vi.stubGlobal("fetch", async () => new Response(body as BodyInit | null, { status: body ? 200 : 404 }));
  it("décompresse ce qui est compressé, laisse le reste tel quel", async () => {
    const plain = new TextEncoder().encode("glTF, un moulin et trois maisons"), text = async (): Promise<string> => new TextDecoder().decode(await readPack("/rue/street.glb"));
    serve(plain);
    expect(await text()).toBe("glTF, un moulin et trois maisons");
    serve(new Uint8Array(gzipSync(plain)));
    expect(await text()).toBe("glTF, un moulin et trois maisons");
  });
  it("un fichier absent se signale", async () => {
    serve(null);
    await expect(readPack("/rue/rien.glb")).rejects.toThrow("Fichier absent : /rue/rien.glb");
  });
});

describe("montrer le décor peu à peu", () => {
  it("quelques objets par image ; ce qui était caché le reste", () => {
    const reveal = openReveal(2), root = new Group(), all = Array.from({ length: 5 }, () => new Mesh()), seen = (): number => all.filter((m) => m.visible).length;
    (all[4] as Mesh).visible = false;
    root.add(...all);
    reveal.add(root);
    expect(seen()).toBe(0);
    expect([reveal.step(), seen(), all[0]?.frustumCulled]).toEqual([4, 2, false]);
    expect([reveal.step(), seen(), all[0]?.frustumCulled]).toEqual([2, 4, true]);
    expect([reveal.step(), seen()]).toEqual([0, 4]);
  });
});

describe("avant l'arrivée du royaume", () => {
  it("ni bête, ni récolte, ni monture : le héros marche en ville", () => {
    const { pack, harvest, angler, fox, mount } = QUIET;
    pack.summon(null);
    pack.hide(true);
    angler.show(null, null, 0.1);
    fox.step(DEPART.at, null, { shown: true, dt: 0.1 });
    expect([pack.step(DEPART, 0.1).hurt, pack.hit(DEPART, 1), pack.resting("a"), harvest.step(DEPART.at, 0.1), harvest.resting("a"), harvest.cut(true), mount.carry("flocon", DEPART, 0.1)]).toEqual([false, [], false, null, false, null, 0]);
  });
});

describe("apparaître en douceur", () => {
  it("l'image d'un arbre lointain et le vrai modèle se relaient ; la portée se lit sur chaque objet", () => {
    expect(BAND).toBeGreaterThan(5);
    expect([nearMask(), farMask(vec2(1, 2), uniform(42), uniform(330))].every((n) => (n as { isNode?: boolean }).isNode)).toBe(true);
    const matter = matterOf(() => new Texture()), faded = matter("Leaves", { shade: true, fade: true }) as MeshStandardNodeMaterial;
    expect(faded).not.toBe(matter("Leaves", { shade: true }));
    expect(faded.maskNode).not.toBeNull();
  });
});

describe("la barre de chargement", () => {
  it("avance avec les fichiers, puis le décor, sans reculer, et finit quand tout se voit", () => {
    const seen: number[] = [], bar = openBar((part) => seen.push(Math.round(part * 100)));
    bar.at("files", 0.5);
    bar.at("files", 1);
    bar.at("files", 0.3);
    bar.at("paint", 1);
    for (const left of [80, 160, 40, 90, 0]) bar.left(left);
    expect(seen).toEqual([23, 45, 55, 89, 100]);
  });
  it("sur un écran 4K, le dessin est limité ; ailleurs, l'écran décide", () => {
    expect(3072 * 1728 * ratioOf("high", 1.25, 3072 * 1728) ** 2).toBeCloseTo(3_700_000, 0);
    expect([ratioOf("high", 2, 1440 * 900), ratioOf("medium", 1, 1200 * 800)]).toEqual([1.5, 1]);
  });
});
