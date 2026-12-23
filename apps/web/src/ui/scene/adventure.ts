/** Le jeu dans la vallée : le héros de l'enfant, ses pas et ses coups, les cristaux, les coffres, les monstres et la caméra qui le suit. */
import { Group, Mesh, OctahedronGeometry, type Object3D, type PerspectiveCamera, Vector3 } from "three";
import { buildHero, type HeroModel } from "../hero3d/heroes";
import { discard } from "../hero3d/kit";
import { buildMonster, type MonsterModel } from "../hero3d/monsters";
import { heroPose, monsterPose, moveOver } from "../hero3d/motion";
import { shade } from "../hero3d/place";
import { Sparks } from "../hero3d/sparks";
import { CHESTS, DOORS, gemSpots, LAIRS, START } from "./course";
import { awake, type Foe, newFoe, stepFoe, strike } from "./foes";
import { avatarNow, cue, dayOf, type Found, pad, readFound, saveFound, setHud } from "./game";
import { dice } from "./kit";
import { look } from "./look";
import { clearReach, type Ground, stepWalker, type Walker } from "./walk";
import { gable, Yard } from "./yard";

/** Le héros est modélisé à taille humaine ; la vallée est à l'échelle d'un jouet. */
const HERO_SIZE = 0.68, FOE_SIZE = 0.62, REACH = 5.6, HIT_AT = 0.17;
const GEM_HUES = [0x39e6ff, 0xff5fc4, 0x8dff4a, 0xffd23f] as const;

const still = (thing: Object3D): void => thing.traverse((o) => { o.castShadow = false; });

function chest(): { group: Group; lid: Group } {
  const box = new Yard(), top = new Yard();
  box.wood.box([1, 0.5, 0.7], 0xc07a3e, { at: [0, 0.25, 0] });
  for (const x of [-0.42, 0.42]) box.plain.box([0.12, 0.54, 0.74], 0xffc53a, { at: [x, 0.25, 0] });
  for (let i = 0; i < 9; i++) box.plain.ball(0.12, i % 3 ? 0xffd23f : 0x39e6ff, { at: [Math.sin(i * 2.4) * 0.3, 0.48, Math.cos(i * 1.9) * 0.18] }, 8);
  top.wood.add(gable(0.72, 0.3, 1), 0xd98a48, { at: [0, 0, 0.35], turn: [0, Math.PI / 2, 0] });
  top.plain.box([0.18, 0.22, 0.08], 0xffc53a, { at: [0, 0, 0.72] });
  const lid = top.build().group, group = box.build().group;
  lid.position.set(0, 0.5, -0.35);
  group.add(lid);
  still(group);
  return { group, lid };
}

interface Beast { foe: Foe; model: MonsterModel; spot: Group }

export class Adventure {
  readonly root = new Group();
  private walker: Walker;
  private hero: HeroModel | null = null;
  private wearing = "";
  private readonly spot = new Group();
  private readonly shadow = shade(0.42);
  private readonly sparks = new Sparks();
  private readonly gems: Mesh[] = [];
  private readonly chests: { group: Group; lid: Group }[];
  private readonly beasts: Beast[];
  private readonly found: Found;
  private readonly roll = dice(77);
  private yaw = 0.05;
  private pitch = 0.2;
  private reach = REACH;
  private stride = 0;
  private hitT = 9;
  private struck = true;
  private cheerT = 9;
  private squash = 0;
  private pops = 0;
  private clock = 0;

  constructor(private readonly ground: Ground, day = dayOf(new Date())) {
    this.walker = { x: START.x, y: ground.floor(START.x, START.z), z: START.z, vy: 0, heading: Math.PI, speed: 0, grounded: true };
    this.found = readFound(day);
    const shape = new OctahedronGeometry(0.24, 0);
    shape.scale(0.8, 1.25, 0.8);
    const skins = GEM_HUES.map((hue) => { const m = look({ edge: 1.2 }); m.vertexColors = false; m.color.setHex(hue); m.emissive.setHex(hue).multiplyScalar(0.45); m.flatShading = true; return m; });
    gemSpots(ground).forEach(({ x, y, z }, i) => {
      const gem = new Mesh(shape, skins[i % skins.length]);
      gem.position.set(x, y, z);
      gem.visible = !this.found.gems.includes(i);
      this.gems.push(gem);
    });
    this.chests = CHESTS.map(({ x, z }, i) => {
      const c = chest();
      c.group.position.set(x, ground.floor(x, z), z);
      c.group.rotation.y = Math.atan2(START.x - x, START.z - z);
      c.lid.rotation.x = this.found.chests.includes(i) ? -1.9 : 0;
      return c;
    });
    this.beasts = LAIRS.map((lair, i) => {
      const model = buildMonster({ kind: lair.kind, boss: false, world: i }), spot = new Group().add(model.root, shade(0.6));
      still(spot);
      spot.scale.setScalar(FOE_SIZE);
      return { foe: newFoe(lair), model, spot };
    });
    this.root.add(this.spot, this.shadow, this.sparks.root, ...this.gems, ...this.chests.map((c) => c.group), ...this.beasts.map((b) => b.spot));
    this.report();
  }

  get at(): { x: number; y: number; z: number } { return this.walker; }

  update(dt: number, camera: PerspectiveCamera): void {
    this.clock += dt;
    this.dress();
    this.move(dt);
    this.fight(dt);
    this.collect();
    this.pose(dt);
    this.animate(dt);
    this.follow(dt, camera);
  }

  /** Le modèle suit le choix et le niveau de l'enfant. */
  private dress(): void {
    const { kind, stage } = avatarNow(), key = `${kind}:${stage}`;
    if (key === this.wearing) return;
    if (this.hero) discard(this.hero.root);
    this.wearing = key;
    this.hero = buildHero(kind, stage);
    still(this.hero.root);
    this.spot.add(this.hero.root);
    this.spot.scale.setScalar(HERO_SIZE);
  }

  private move(dt: number): void {
    this.yaw -= pad.turn;
    this.pitch = Math.min(1.05, Math.max(0.06, this.pitch + pad.tilt));
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), before = this.walker;
    const steer = { dx: pad.x * cos - pad.y * sin, dz: -pad.x * sin - pad.y * cos, jump: pad.jump };
    this.walker = stepWalker(before, steer, dt, this.ground);
    if (pad.jump && before.grounded) cue("jump");
    if (!before.grounded && this.walker.grounded) { this.squash = 1; if (before.vy < -4) cue("land"); }
    // La caméra revient doucement derrière le héros quand il court de côté.
    if (pad.turn === 0) this.yaw -= pad.x * dt * 0.9;
    pad.turn = pad.tilt = 0;
    pad.jump = false;
  }

  private fight(dt: number): void {
    this.hitT += dt;
    if (pad.hit && this.hitT > 0.3) { this.hitT = 0; this.struck = false; cue("swing"); }
    pad.hit = false;
    for (const b of this.beasts) stepFoe(b.foe, this.walker, dt, { ground: this.ground, roll: this.roll });
    if (this.struck || this.hitT < HIT_AT) return;
    this.struck = true;
    for (const f of strike(this.beasts.map((b) => b.foe), this.walker, this.ground)) {
      const down = !awake(f);
      this.burst({ x: f.x, y: this.ground.floor(f.x, f.z), z: f.z }, down ? "#ffd76a" : "#ffffff", down ? 22 : 8);
      cue(down ? "pop" : "hit");
      if (down) this.pops += 1;
    }
    this.report();
  }

  private burst(at: { x: number; y: number; z: number }, color: string, count: number): void {
    this.sparks.root.position.set(at.x, at.y, at.z);
    this.sparks.burst([0, 0.6, 0], color, count);
  }

  private collect(): void {
    const { x, y, z } = this.walker;
    this.gems.forEach((gem, i) => {
      if (!gem.visible || Math.hypot(gem.position.x - x, gem.position.z - z) > 0.95 || Math.abs(gem.position.y - y - 0.7) > 0.95) return;
      gem.visible = false;
      this.found.gems.push(i);
      this.burst({ x: gem.position.x, y: gem.position.y - 0.6, z: gem.position.z }, `#${(GEM_HUES[i % GEM_HUES.length] as number).toString(16).padStart(6, "0")}`, 12);
      this.keep("gem");
    });
    CHESTS.forEach((c, i) => {
      if (this.found.chests.includes(i) || Math.hypot(c.x - x, c.z - z) > 1.25) return;
      this.found.chests.push(i);
      this.cheerT = 0;
      this.burst({ x: c.x, y: this.ground.floor(c.x, c.z), z: c.z }, "#ffd23f", 40);
      this.keep("chest");
    });
    this.report();
  }

  private keep(what: "gem" | "chest"): void {
    saveFound(this.found);
    cue(what);
    if (this.found.gems.length < this.gems.length || this.found.chests.length < CHESTS.length) return;
    this.cheerT = 0;
    cue("all");
  }

  private report(): void {
    const { x, z } = this.walker, door = DOORS.find((d) => Math.hypot(d.x - x, d.z - z) < d.r)?.door ?? null;
    setHud({ status: "ready", gems: this.found.gems.length, gemsMax: this.gems.length, chests: this.found.chests.length, chestsMax: CHESTS.length, pops: this.pops, door });
  }

  private pose(dt: number): void {
    const h = this.hero, w = this.walker;
    if (!h) return;
    this.cheerT += dt;
    this.squash = Math.max(0, this.squash - dt * 5);
    this.stride += w.speed * dt * 2.9;
    const run = Math.min(1, w.speed / 5), swing = Math.sin(this.stride);
    const act = !moveOver("attack", this.hitT) ? "attack" : !moveOver("cheer", this.cheerT) && run < 0.1 ? "cheer" : "idle";
    const p = heroPose(act, act === "attack" ? this.hitT : act === "cheer" ? this.cheerT : this.clock);
    const air = w.grounded ? 0 : 1, busy = act === "attack" ? 1 : 0;
    this.spot.position.set(w.x, w.y, w.z);
    this.spot.rotation.y = w.heading;
    h.root.position.set(0, p.up + Math.abs(swing) * 0.09 * run * (1 - air), p.forward * 0.35);
    h.root.rotation.set(p.lean * 0.6 + run * 0.16, p.spin, 0);
    h.root.scale.set(1 + this.squash * 0.1, 1 - this.squash * 0.14 + air * 0.05, 1 + this.squash * 0.1);
    h.head.rotation.x = p.nod - run * 0.1;
    const arm = swing * 0.95 * run;
    h.armL.rotation.set(air && !busy ? -2.2 : p.armL + arm, 0, -0.14 - air * 0.4);
    h.armR.rotation.set(busy ? p.armR : air ? -1.9 : p.armR - arm, 0, 0.14 + air * 0.4);
    h.legL.rotation.x = air ? -0.7 : p.legs - swing * 1.05 * run;
    h.legR.rotation.x = air ? 0.5 : -p.legs + swing * 1.05 * run;
    h.eyes.scale.y = p.eyes;
    h.drift.rotation.x = 0.12 + run * 0.65 + Math.sin(this.clock * (3 + run * 8)) * 0.1;
    h.aura.rotation.y = this.clock * 0.8;
    const floor = this.ground.floor(w.x, w.z), high = Math.max(0, w.y - floor);
    this.shadow.position.set(w.x, floor + 0.05, w.z);
    this.shadow.scale.setScalar(Math.max(0.4, 1 - high * 0.3));
  }

  private animate(dt: number): void {
    this.gems.forEach((gem, i) => { gem.rotation.y = this.clock * 1.8 + i; });
    this.chests.forEach((c, i) => { if (this.found.chests.includes(i)) c.lid.rotation.x += (-1.9 - c.lid.rotation.x) * Math.min(1, dt * 7); });
    for (const { foe, model, spot } of this.beasts) {
      const p = monsterPose(foe.move, foe.move === "idle" ? this.clock + foe.homeX : foe.t);
      spot.visible = foe.hp > 0 || foe.t < 0.8;
      spot.position.set(foe.x, this.ground.floor(foe.x, foe.z) + 0.03, foe.z);
      spot.rotation.y = foe.heading;
      const hop = foe.move === "idle" && model.hover === 0 ? Math.abs(Math.sin((this.clock + foe.homeX) * 5)) * 0.18 : 0;
      model.root.position.set(0, model.hover + p.up + hop, -p.back);
      model.root.rotation.y = p.spin;
      model.root.scale.set(p.size * (2 - p.squash), p.size * p.squash, p.size * (2 - p.squash));
      model.flapL.rotation.z = p.flap;
      model.flapR.rotation.z = -p.flap;
    }
    this.sparks.step(dt);
  }

  /** Caméra à la troisième personne : derrière, au-dessus, jamais dans une maison ni sous terre. */
  private follow(dt: number, camera: PerspectiveCamera): void {
    const w = this.walker, portrait = camera.aspect < 0.8 ? 1.25 : 1;
    const want = clearReach(this.ground.solids, w, this.yaw, REACH * portrait);
    this.reach += (want - this.reach) * Math.min(1, dt * (want < this.reach ? 14 : 3));
    const flat = Math.cos(this.pitch) * this.reach, x = w.x + Math.sin(this.yaw) * flat, z = w.z + Math.cos(this.yaw) * flat;
    const y = Math.max(w.y + 1.2 + Math.sin(this.pitch) * this.reach, this.ground.floor(x, z) + 0.6);
    const ease = Math.min(1, dt * 12);
    camera.position.lerp(this.goal.set(x, y, z), camera.position.distanceTo(this.goal.set(x, y, z)) > 14 ? 1 : ease);
    camera.lookAt(this.goal.set(w.x, w.y + 1.75, w.z));
  }
  private readonly goal = new Vector3();
}
