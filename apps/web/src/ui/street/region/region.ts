/** La région entière autour de Valdoré : sol, eau, villes et plantes, d'un seul tenant et sans écran d'attente. */
import { Group } from "three/webgpu";
import { type Assets, meshesOf } from "../assets";
import type { Tier } from "../gauge";
import type { Ground, Spot } from "../ground";
import type { Matter } from "../matter";
import { buildFlora, REACH } from "./flora";
import { type Flames, castFlames } from "./flames";
import { footing } from "./footing";
import { buildHamlets, type Hamlets, type PartsOf } from "./hamlet";
import { type Land, raiseLand } from "./land";
import { Garden } from "./sow";
import { buildTerrain, grain } from "./terrain";

export interface Region { root: Group; ground: Ground; land: Land; flames: Flames; sails: Hamlets["sails"]; bridge: Hamlets["bridge"]; city: Hamlets["city"]; fresco: Hamlets["fresco"]; follow(at: Spot, tier: Tier, dt: number): void }

/** Retrouve un modèle par son nom dans les trois fichiers de décor. */
export function shelf(assets: Pick<Assets, "plants" | "props" | "region">): PartsOf {
  const kept = new Map<string, ReturnType<PartsOf>>();
  return (model) => {
    const known = kept.get(model);
    if (known) return known;
    const found = assets.region.getObjectByName(model) ?? assets.plants.getObjectByName(model) ?? assets.props.getObjectByName(model), parts = found ? meshesOf(found as Group) : [];
    kept.set(model, parts);
    return parts;
  };
}
export function buildRegion(assets: Assets, matter: Matter): Region {
  const land = raiseLand(), garden = new Garden(land), parts = shelf(assets), root = new Group();
  const hamlets = buildHamlets(land, parts, matter), flora = buildFlora(garden, parts, { matter, atlas: assets.texture("far") });
  const flames = castFlames(land, parts, matter), crossing = { up: false, city: false };
  root.add(buildTerrain(land, grain()), hamlets.root, flora.root, flames.root);
  return {
    root, land, flames, sails: hamlets.sails, fresco: hamlets.fresco, ground: footing(land, garden, crossing),
    bridge: (up) => { crossing.up = up; hamlets.bridge(up); },
    city: (up) => { crossing.city = up; hamlets.city(up); },
    follow: (at, tier, dt) => { hamlets.follow(at, dt); flames.step(dt); flora.follow(at, REACH[tier]); },
  };
}
