/** Éclats qui jaillissent d'un coup, d'un repas ou d'une évolution : une petite réserve réutilisée, sans rien créer en jeu. */
import { Group, type Mesh, type MeshStandardMaterial } from "three";
import { gem, paint, type Vec } from "./kit";

interface Spark { mesh: Mesh<Mesh["geometry"], MeshStandardMaterial>; speed: [number, number, number]; life: number }

export class Sparks {
  readonly root = new Group();
  private readonly pool: Spark[];
  private next = 0;

  constructor(size = 48, private readonly random: () => number = Math.random) {
    this.pool = Array.from({ length: size }, () => {
      const mesh = gem(0.06, paint("#ffffff", { glow: 1 })) as Spark["mesh"];
      mesh.visible = false;
      this.root.add(mesh);
      return { mesh, speed: [0, 0, 0], life: 0 };
    });
  }

  burst(at: Vec, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const spark = this.pool[this.next++ % this.pool.length] as Spark;
      const angle = this.random() * Math.PI * 2;
      const push = 1.2 + this.random() * 2.2;
      spark.mesh.position.set(...at);
      spark.mesh.material.color.set(color);
      spark.mesh.material.emissive.set(color);
      spark.speed = [Math.cos(angle) * push, 1.2 + this.random() * 2.6, Math.sin(angle) * push];
      spark.life = 0.9;
    }
  }

  step(dt: number): void {
    for (const s of this.pool) {
      s.life = Math.max(0, s.life - dt);
      s.mesh.visible = s.life > 0;
      if (s.life === 0) continue;
      s.speed[1] -= 6 * dt;
      s.mesh.position.set(s.mesh.position.x + s.speed[0] * dt, Math.max(0.05, s.mesh.position.y + s.speed[1] * dt), s.mesh.position.z + s.speed[2] * dt);
      s.mesh.rotation.x += dt * 8;
      s.mesh.scale.setScalar(s.life);
    }
  }
}
