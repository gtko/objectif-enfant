/** Les petites lumières de l'histoire : l'étincelle, les cent lanternes et celle que porte le héros la nuit. */
import { AdditiveBlending, Color, CylinderGeometry, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, SphereGeometry, Sprite, SpriteNodeMaterial } from "three/webgpu";
import { float, uv, vec3 } from "three/tsl";
import type { Spot } from "../ground";

/** L'étincelle : un petit cœur très clair dans un halo doré. */
export function sparkle(wide = 0.62, strong = 1): Mesh {
  const core = new Mesh(new SphereGeometry(0.035, 12, 8), new MeshBasicMaterial({ color: new Color(6, 4.6, 1.6) })), halo = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  halo.colorNode = vec3(3, 1.7, 0.35).mul(strong);
  halo.opacityNode = float(1).sub(uv().sub(0.5).length().mul(2)).clamp(0, 1).pow(2.4);
  // Rien sous ce seuil : sinon le calcul des ombres de contact dessine le carré du halo.
  halo.alphaTest = 0.05;
  const glow = new Sprite(halo);
  glow.scale.setScalar(wide);
  return core.add(glow);
}
/** Cent petites lanternes, posées en rond, qui montent en se balançant. */
export function castLanterns(): { root: InstancedMesh; rise(t: number): void } {
  const root = new InstancedMesh(new CylinderGeometry(0.11, 0.15, 0.32, 8), new MeshBasicMaterial({ color: new Color(3.4, 1.7, 0.45) }), 100), peg = new Object3D();
  root.frustumCulled = false;
  root.visible = false;
  return {
    root,
    rise: (t) => {
      for (let i = 0; i < 100; i++) {
        const turn = i * 2.4, far = 3 + Math.sqrt(i) * 1.5, up = Math.max(0, t - (i % 13) * 0.25) * (0.9 + (i % 7) * 0.12);
        peg.position.set(Math.sin(turn) * far + Math.sin(t * 0.7 + i) * 0.4, 0.4 + up, Math.cos(turn) * far + Math.cos(t * 0.6 + i) * 0.4);
        peg.updateMatrix();
        root.setMatrixAt(i, peg.matrix);
      }
      root.instanceMatrix.needsUpdate = true;
    },
  };
}
export interface Lamp { root: Mesh; follow(hero: { at: Spot; y: number; heading: number }, on: boolean, dt: number): void }
/** Une lanterne qui flotte à côté du héros et se balance quand il marche. */
export function castLamp(): Lamp {
  const root = new Mesh(new CylinderGeometry(0.055, 0.08, 0.18, 8), new MeshBasicMaterial({ color: new Color(3.4, 1.7, 0.45) }));
  let clock = 0;
  root.add(sparkle(1, 0.35));
  root.visible = false;
  return {
    root,
    follow: (hero, on, dt) => {
      clock += dt;
      root.visible = on;
      const side = hero.heading - Math.PI / 2;
      root.position.set(hero.at.x + Math.sin(side) * 0.62, hero.y + 1.25 + Math.sin(clock * 2.2) * 0.07, hero.at.z + Math.cos(side) * 0.62);
      root.rotation.z = Math.sin(clock * 3) * 0.12;
    },
  };
}
