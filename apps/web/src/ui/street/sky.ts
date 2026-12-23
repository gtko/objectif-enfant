/** Fin d'après-midi : soleil bas et chaud, ciel peint, brume au loin. */
import { BackSide, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial, type Scene, SphereGeometry, Vector3 } from "three/webgpu";
import { cameraPosition, color, densityFogFactor, dot, float, fog, max, mix, mx_fractal_noise_float, normalize, positionLocal, positionWorld, pow, smoothstep, time, vec3 } from "three/tsl";

/** Même direction que dans Blender : la lumière indirecte a été calculée avec ce soleil. */
export const SUN = new Vector3(14, 27, 16);
const HAZE = 0xd8e2ea;

function dome(): Mesh {
  const paint = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  const ray = normalize(positionLocal), up = max(ray.y, 0), sun = max(dot(ray, normalize(vec3(SUN.x, SUN.y, SUN.z))), 0);
  const blue = mix(mix(color(0xffe3ba), color(0x9ccbf2), smoothstep(0, 0.28, up)), color(0x3f7fd8), smoothstep(0.2, 0.8, up));
  // Nuages : du bruit étiré vers l'horizon, qui dérive lentement.
  const drift = vec3(ray.x.div(up.add(0.18)), ray.z.div(up.add(0.18)), time.mul(0.006));
  const cloud = smoothstep(0.02, 0.5, mx_fractal_noise_float(drift.mul(1.1), 4)).mul(smoothstep(0.03, 0.22, up)).mul(0.85);
  paint.colorNode = mix(blue, color(0xfff6ea), cloud).add(color(0xffc880).mul(pow(sun, float(28)).mul(0.45)));
  const mesh = new Mesh(new SphereGeometry(1200, 32, 20), paint);
  mesh.frustumCulled = false;
  return mesh;
}

export interface Daylight { group: Group; sun: DirectionalLight; /** Lumière du ciel, pour ce qui bouge. */ ambient: HemisphereLight; follow(at: { x: number; y: number; z: number }): void }

/** `shadow` : définition de la carte d'ombres. Le soleil suit le héros pour garder des ombres nettes autour de lui. */
export function daylight(scene: Scene, shadow: number): Daylight {
  const group = new Group(), sky = dome(), sun = new DirectionalLight(0xffffff, 5.2);
  sun.color.setRGB(1, 0.83, 0.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow, shadow);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 110 });
  sun.shadow.normalBias = 0.075;
  sun.shadow.radius = 3;
  const ambient = new HemisphereLight(0xa9c8ff, 0x9a8a62, 1.5);
  group.add(sky, sun, sun.target, ambient);
  scene.background = new Color(HAZE);
  scene.fog = new FogExp2(HAZE, 0.0042);
  // La brume se dore du côté du soleil et reste bleutée de l'autre.
  const toward = max(dot(normalize(positionWorld.sub(cameraPosition)), normalize(vec3(SUN.x, SUN.y * 0.35, SUN.z))), 0);
  scene.fogNode = fog(mix(color(0xcfdfef), color(0xffdfae), pow(toward, float(3))), densityFogFactor(float(0.0046)));
  scene.add(group);
  /** Déplacement par pas : sinon le bord des ombres tremble quand on marche. */
  const snap = (v: number): number => Math.round(v / 4) * 4;
  const follow = ({ x, y, z }: { x: number; y: number; z: number }): void => {
    sun.target.position.set(snap(x), snap(y), snap(z));
    sun.position.copy(SUN).multiplyScalar(1.6).add(sun.target.position);
    sky.position.set(x, y, z);
  };
  follow({ x: 0, y: 0, z: 0 });
  return { group, sun, ambient, follow };
}
