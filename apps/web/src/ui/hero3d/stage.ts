/** La scène 3D du héros : modèles, décor, caméra et boucle d'animation. Chargée à la demande (three est lourd). */
import { ACESFilmicToneMapping, PCFSoftShadowMap, PerspectiveCamera, Scene, WebGLRenderer, type Group } from "three";
import type { HeroKind, Monster } from "@objectif-enfant/core";
import { buildHero, type HeroModel } from "./heroes";
import { ball, discard, joint, lock, type Vec } from "./kit";
import { buildMonster, type MonsterModel } from "./monsters";
import { heroPose, hitDelayMs, MONSTER_TIME, monsterPose, moveOver, type HeroMove, type MonsterMove } from "./motion";
import { buildPlace, shade, type Camp } from "./place";
import { Sparks } from "./sparks";

export type Painter = Pick<WebGLRenderer, "render" | "setSize" | "setPixelRatio" | "dispose">;
export interface StageOptions {
  /** Remplacé dans les tests, qui n'ont pas de carte graphique. */
  painter?: Painter;
  /** L'appareil demande moins d'animations : le décor et l'attente restent immobiles. */
  calm?: boolean;
}

function makePainter(canvas: HTMLCanvasElement): Painter {
  const painter = new WebGLRenderer({ canvas, antialias: true });
  painter.shadowMap.enabled = true;
  painter.shadowMap.type = PCFSoftShadowMap;
  painter.toneMapping = ACESFilmicToneMapping;
  painter.toneMappingExposure = 1.12;
  return painter;
}
const HERO_X = -1.15;
const MONSTER_X = 1.25;
const GOLD = "#ffd76a";

export class HeroStage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(34, 1, 0.1, 60);
  private readonly painter: Painter;
  private readonly calm: boolean;
  private readonly sparks = new Sparks();
  private readonly heroSpot: Group;
  private readonly monsterSpot: Group;
  private readonly snack = joint([0, 0, 0], ball(0.12, "#ff4d3d"), lock([[0, 0.1, 0], [0.03, 0.15, 0], [0.1, 0.18, 0]], 0.035, "#5fd23c"));
  private camp: Camp | null = null;
  private world = -1;
  private hero: HeroModel | null = null;
  private monster: MonsterModel | null = null;
  private move: HeroMove = "idle";
  private moveT = 0;
  private monsterMove: MonsterMove = "idle";
  private monsterT = 0;
  private asleep = false;
  private clock = 0;
  private view = 0;
  private frame = 0;
  private last = 0;
  private hits: { at: number; run: () => void }[] = [];

  constructor(canvas: HTMLCanvasElement, options: StageOptions = {}) {
    this.painter = options.painter ?? makePainter(canvas);
    this.painter.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.calm = options.calm ?? false;
    this.heroSpot = joint([0, 0, 0], shade(0.62));
    this.monsterSpot = joint([MONSTER_X, 0, 0]);
    this.snack.visible = false;
    this.scene.add(this.heroSpot, this.monsterSpot, this.sparks.root, this.snack);
    this.setWorld(0);
  }

  setWorld(world: number): void {
    if (world === this.world) return;
    if (this.camp) discard(this.camp.root);
    this.world = world;
    this.camp = buildPlace(this.scene, world);
  }

  setHero(kind: HeroKind, stage: number): void {
    if (this.hero) discard(this.hero.root);
    this.hero = buildHero(kind, stage);
    this.heroSpot.add(this.hero.root);
  }

  /** Fait entrer un monstre (le héros se met en garde), ou null pour revenir au camp. */
  setMonster(monster: Monster | null): void {
    for (const old of [...this.monsterSpot.children]) discard(old);
    this.monster = monster ? buildMonster(monster) : null;
    if (!this.monster || !monster) return;
    this.monsterSpot.scale.setScalar(monster.boss ? 1.18 : 1);
    this.monsterSpot.add(this.monster.root, shade(monster.boss ? 0.85 : 0.65));
    this.monsterMove = "enter";
    this.monsterT = 0;
  }

  setSleeping(asleep: boolean): void {
    this.asleep = asleep;
    if (asleep || this.move === "sleep") this.start(asleep ? "sleep" : "idle");
  }

  play(move: Exclude<HeroMove, "idle" | "sleep">): void {
    if (this.asleep) return;
    // Appuis très rapides : le coup en cours continue, mais chaque appui touche.
    if (move === "attack" && (this.move === "special" || (this.move === "attack" && this.moveT < 0.2))) { this.strike(move); return; }
    this.start(move);
    if (move === "attack" || move === "special") this.later(hitDelayMs(move), () => this.strike(move));
  }

  /** Pluie d'éclats dorés : une évolution. */
  shine(): void {
    this.sparks.burst([this.heroSpot.position.x, 1.2, 0.2], GOLD, 40);
    this.play("cheer");
  }

  /** Le monstre est battu : il tournoie et disparaît. */
  defeat(): void {
    this.monsterMove = "fall";
    this.monsterT = 0;
    this.sparks.burst([MONSTER_X, 0.9, 0.2], GOLD, 26);
  }

  resize(width: number, height: number): void {
    this.painter.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  run(): void {
    this.last = performance.now();
    const loop = (now: number) => {
      this.frame = requestAnimationFrame(loop);
      if (document.hidden) { this.last = now; return; }
      this.step(Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Avance l'animation de `dt` secondes et dessine une image. */
  step(dt: number): void {
    this.clock += this.calm ? 0 : dt;
    this.moveT += dt;
    this.monsterT += dt;
    for (const hit of this.hits) hit.at -= dt * 1000;
    const due = this.hits.filter((h) => h.at <= 0);
    this.hits = this.hits.filter((h) => h.at > 0);
    for (const hit of due) hit.run();
    if (moveOver(this.move, this.moveT)) this.start(this.asleep ? "sleep" : "idle");
    this.view += ((this.monster ? 1 : 0) - this.view) * Math.min(1, dt * 5);
    this.poseHero();
    this.poseMonster();
    this.poseCamp();
    this.poseCamera();
    this.sparks.step(dt);
    this.painter.render(this.scene, this.camera);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    for (const thing of [...this.scene.children]) discard(thing);
    this.painter.dispose();
  }

  private start(move: HeroMove): void {
    this.move = move;
    this.moveT = 0;
  }

  private later(at: number, run: () => void): void {
    this.hits.push({ at, run });
  }

  private strike(move: "attack" | "special"): void {
    if (!this.monster) return;
    const at: Vec = [MONSTER_X - 0.45, 0.95, 0.35];
    this.sparks.burst(at, move === "special" ? "#8feaff" : "#fff0b0", move === "special" ? 30 : 8);
    if (this.monsterMove === "fall") return;
    this.monsterMove = "hurt";
    this.monsterT = 0;
  }

  private poseHero(): void {
    const h = this.hero;
    if (!h) return;
    const t = this.move === "idle" || this.move === "sleep" ? this.clock : this.moveT;
    const p = heroPose(this.move, t);
    const lying = this.move === "sleep";
    const facing = 0.3 + this.view * 0.75;
    this.heroSpot.position.x = HERO_X * this.view + p.forward * this.view;
    h.root.position.set(0, p.up, lying ? 0.75 : 0);
    // Il dort sur le côté du feu, allongé en travers de l'image.
    h.root.rotation.set(lying ? -Math.PI / 2 : p.lean * 0.6, lying ? 0 : facing + p.spin, lying ? Math.PI / 2 - 0.25 : 0);
    if (lying) h.root.position.x = 0.85;
    h.head.rotation.x = p.nod;
    h.armL.rotation.set(p.armL, 0, -0.14);
    h.armR.rotation.set(p.armR, 0, 0.14);
    h.legL.rotation.x = p.legs;
    h.legR.rotation.x = -p.legs;
    h.eyes.scale.y = p.eyes;
    h.drift.rotation.x = 0.12 + Math.sin(this.clock * 2.6) * 0.1;
    for (const held of h.gear) held.visible = !lying;
    h.aura.visible = !lying;
    h.aura.rotation.y = this.clock * 0.8;
    this.snack.visible = this.move === "eat" && this.moveT < 1.6;
    this.snack.position.set(this.heroSpot.position.x - 0.16, 1.32, 0.52);
    this.snack.scale.setScalar(Math.max(0.2, 1 - this.moveT / 2));
  }

  private poseMonster(): void {
    const m = this.monster;
    if (!m) return;
    const time = MONSTER_TIME[this.monsterMove];
    if (this.monsterMove !== "fall" && time > 0 && this.monsterT >= time) this.monsterMove = "idle";
    const p = monsterPose(this.monsterMove, this.monsterMove === "idle" ? this.clock : this.monsterT);
    m.root.position.set(p.back, m.hover + p.up, 0);
    m.root.rotation.y = -0.75 + p.spin;
    m.root.scale.set(p.size * (2 - p.squash), p.size * p.squash, p.size * (2 - p.squash));
    m.flapL.rotation.z = p.flap;
    m.flapR.rotation.z = -p.flap;
  }

  private poseCamp(): void {
    if (!this.camp) return;
    const flicker = Math.sin(this.clock * 11) * 0.12 + Math.sin(this.clock * 17.3) * 0.08;
    this.camp.flames.scale.set(1 - flicker * 0.4, 1 + flicker, 1 - flicker * 0.4);
    this.camp.fire.intensity = 9 + flicker * 12;
  }

  /** La caméra recule sur un écran étroit pour garder le héros et le monstre dans l'image. */
  private poseCamera(): void {
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const wide = 1.35 + this.view * 1.4;
    const distance = Math.max(5.6, wide / (half * this.camera.aspect));
    this.camera.position.set(Math.sin(this.clock * 0.25) * 0.18, 1.55, distance);
    this.camera.lookAt(0, 1.12, 0);
  }
}
