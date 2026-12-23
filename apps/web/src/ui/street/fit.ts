/** Ajuste les mouvements à chaque corps : ils ont été enregistrés sur un autre squelette, aux épaules plus larges et aux jambes plus courtes. */
import { AnimationClip, type KeyframeTrack, type Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three/webgpu";

interface Bone { turn: Quaternion; at: Vector3; parent: string | null }
const HIPS = "pelvis", FOOT = "foot_l", UP = 2;

/** La pose de repos : orientation de chaque os dans le monde, et place du bassin et du pied. */
function restOf(body: Object3D): Map<string, Bone> {
  const rest = new Map<string, Bone>();
  body.updateMatrixWorld(true);
  body.traverse((o) => { rest.set(o.name, { turn: o.getWorldQuaternion(new Quaternion()), at: o.getWorldPosition(new Vector3()), parent: o.parent?.name ?? null }); });
  return rest;
}
/** Chaque os garde le même écart avec sa pose de repos, vu du monde. */
function turned(track: KeyframeTrack, before: Quaternion, after: Quaternion): KeyframeTrack {
  const values = Float32Array.from(track.values), q = new Quaternion();
  for (let i = 0; i < values.length; i += 4) q.fromArray(values, i).premultiply(before).multiply(after).toArray(values, i);
  return new QuaternionKeyframeTrack(track.name, track.times, values);
}
/** Le bassin suit la longueur des jambes : les pieds restent au sol. */
function raised(track: KeyframeTrack, from: Map<string, Bone>, to: Map<string, Bone>): KeyframeTrack {
  const high = (rest: Map<string, Bone>, bone: string): number => rest.get(bone)?.at.y ?? 0, sole = high(from, FOOT), ground = high(to, FOOT);
  const longer = (high(to, HIPS) - ground) / (high(from, HIPS) - sole || 1);
  return new VectorKeyframeTrack(track.name, track.times, Float32Array.from(track.values, (v, i) => (i % 3 === UP ? ground + (v - sole) * longer : v * longer)));
}

/** Les mouvements de `source` pour le corps `target`. Les longueurs d'os restent celles du corps. */
export function fitMoves(moves: readonly AnimationClip[], source: Object3D, target: Object3D): AnimationClip[] {
  const from = restOf(source), to = restOf(target), gaps = new Map<string, Quaternion>();
  for (const [name, bone] of from) { const own = to.get(name); if (own) gaps.set(name, bone.turn.clone().invert().multiply(own.turn)); }
  const same = new Quaternion(), fit = (track: KeyframeTrack): KeyframeTrack[] => {
    const cut = track.name.lastIndexOf("."), bone = track.name.slice(0, cut), kind = track.name.slice(cut + 1), gap = gaps.get(bone);
    if (!gap) return [];
    if (kind === "quaternion") return [turned(track, (gaps.get(from.get(bone)?.parent ?? "") ?? same).clone().invert(), gap)];
    return kind === "position" && bone === HIPS ? [raised(track, from, to)] : [];
  };
  return moves.map((clip) => new AnimationClip(clip.name, clip.duration, clip.tracks.flatMap(fit)));
}
