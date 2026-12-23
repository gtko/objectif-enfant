import { AnimationClip, Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { fitMoves } from "../src/ui/street/fit";

const bend = (angle: number): Quaternion => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle);
/** Un petit squelette debout : bassin, pied et bras. */
function skeleton(hips: number, shoulder: number, tilt: number): Object3D {
  const bone = (name: string, at: [number, number, number], angle = 0): Object3D => { const o = new Object3D(); o.name = name; o.position.set(...at); o.quaternion.copy(bend(angle)); return o; };
  const root = bone("root", [0, 0, 0]), pelvis = bone("pelvis", [0, 0, hips]), foot = bone("foot_l", [0, 0, 0.1 - hips]), arm = bone("upperarm_l", [shoulder, 0, 0], tilt);
  root.rotation.x = -Math.PI / 2;
  return root.add(pelvis.add(foot, arm.add(bone("hand_l", [1, 0, 0], tilt / 2))));
}
const move = new AnimationClip("Salut", 1, [
  new VectorKeyframeTrack("pelvis.position", [0], [0.1, 0, 1.1]),
  new VectorKeyframeTrack("upperarm_l.position", [0], [0.5, 0, 0]),
  new QuaternionKeyframeTrack("upperarm_l.quaternion", [0], bend(0.2 + 0.6).toArray()),
  new QuaternionKeyframeTrack("inconnu.quaternion", [0], [0, 0, 0, 1]),
]);

describe("les mouvements à la taille de chacun", () => {
  const source = skeleton(1.1, 0.5, 0.2), body = skeleton(2.1, 0.3, 0.5), [clip] = fitMoves([move], source, body), track = (name: string) => clip?.tracks.find((t) => t.name === name);
  it("les épaules gardent leur place, les os inconnus sont oubliés", () => {
    expect(clip?.tracks.map((t) => t.name)).toEqual(["pelvis.position", "upperarm_l.quaternion"]);
    expect(clip?.name).toBe("Salut");
  });
  it("le bassin monte avec la longueur des jambes", () => {
    expect([...(track("pelvis.position")?.values ?? [])].map((v) => Number(v.toFixed(3)))).toEqual([0.2, 0, 2.1]);
  });
  it("l'os tourne du même angle, à partir de sa propre pose de repos", () => {
    expect(new Quaternion().fromArray(track("upperarm_l.quaternion")?.values ?? []).angleTo(bend(0.5 + 0.6))).toBeLessThan(0.001);
  });
});
