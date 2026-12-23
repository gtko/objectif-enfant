/** Tout ce qui joue dans la rue, et l'état d'une partie en cours. Des types seulement. */
import type { PerspectiveCamera } from "three/webgpu";
import type { Beacon, Parcel } from "./beacon";
import type { Neighbour } from "./folks";
import type { Gear } from "./gear";
import type { Spot, Town } from "./ground";
import type { Eye, Runner } from "./hero";
import type { Kid } from "./kid/body";
import type { Clouds } from "./late/clouds";
import type { Trail } from "./coach/trail";
import type { Life } from "./life/life";
import type { Region } from "./region/region";
import type { Burst } from "./skills/burst";
import type { Daylight } from "./sky";
import type { Director } from "./tale/director";
import type { Angler } from "./wild/angler";
import type { Mount } from "./wild/mount";
import type { Fox } from "./wild/fox";
import type { Lamp } from "./tale/lamp";
import type { Harvest } from "./wild/harvest";
import type { Pack } from "./wild/pack";
import type { Atlas } from "./wild/wilds";

export interface Cast {
  /** Tout le royaume est là. Avant, on ne joue qu'en ville : ni cinématique, ni bête, ni récolte. */ whole: boolean;
  town: Town; region: Pick<Region, "follow" | "flames" | "sails" | "bridge" | "city" | "fresco">;
  folks: readonly Neighbour[]; hero: Kid; gear: Gear; beacon: Beacon; /** Chemin lumineux vers le but. */ trail: Trail; parcel: Parcel; camera: PerspectiveCamera; light: Daylight;
  pack: Pack; harvest: Harvest; angler: Angler; fox: Fox; mount: Mount; /** Passants, oiseaux, papillons. */ life: Life; /** Lanterne portée la nuit. */ lamp: Lamp; clouds: Clouds; burst: Burst; director: Director; wilds: Atlas;
}
export interface View { x: number; y: number; z: number; lx: number; ly: number; lz: number }
export interface State {
  runner: Runner; eye: Eye; item: Spot | null; /** Mission dont l'objet est posé. */ laid: number; stride: number; swing: number;
  /** Annonce affichée, et temps qu'il lui reste. */
  said: string | null; shout: number;
  view: View | null; /** Chef vaincu : la suite arrive dans un instant. */ won: number; /** Répit avant l'étage suivant de la tour. */ breath: number; /** Où revenir après une scène revue. */ back: Runner | null; /** Technique : repos restant, temps de protection, temps de bond. */ wait: number; guard: number; dash: number; /** Chutes depuis la dernière victoire. */ falls: number; /** Temps avant de chercher l'eau à nouveau. */ look: number; /** Direction de l'eau. */ cast: number; /** Dernière ville traversée. */ town: string;
}
