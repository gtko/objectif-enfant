/** Le camp en 3D dans un grand bouton : l'enfant tapote, son héros travaille. Sans 3D, une image prend sa place. */
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Save } from "../quest";
import { goodOf } from "../shop";
import { type Job, TAPS } from "../tale/camp";
import { type Noise, sfx } from "../voice";
import type { Campsite } from "./campsite";
import { FIRST_LOOK } from "./look";
import type { Scenery } from "./stand";
import { useStand } from "./useStand";

const NOISES: Readonly<Record<Job, Noise>> = { recolte: "cueille", peche: "plouf", chasse: "coup" };

export function CampView({ save, disabled, onHelp, children }: { save: Save; disabled: boolean; onHelp(): void; children: ReactNode }) {
  const site = useRef<Campsite | null>(null), { camp, worn } = save, last = useRef(save), [gain, setGain] = useState<{ n: number; found: boolean } | null>(null);
  const { canvas, stand, shown, failed, spin } = useStand(save.look ?? FIRST_LOOK, goodOf(worn.cloth)?.dye, async (): Promise<Scenery> => {
    const { campsite } = await import("./campsite");
    return async (matter) => (site.current = await campsite(matter));
  });
  useEffect(() => { last.current = save; });
  // Seuls le travail et la tenue changent le décor ; un coup de main ne refait rien.
  useEffect(() => { if (stand) site.current?.equip(stand.kid, last.current).catch(() => undefined); }, [stand, camp.job, worn]);
  const tap = (): void => {
    const done = (camp.taps + 1) % TAPS === 0;
    site.current?.help(done);
    sfx(NOISES[camp.job], 0.35);
    if (done) sfx("ecus", 0.35);
    setGain({ n: camp.taps, found: done });
    onHelp();
  };
  return (
    <button type="button" className="st-help" disabled={disabled} onClick={tap} {...spin}>
      {failed ? <img src={`/rue/objets/${worn.cloth ?? "violet"}.webp`} alt="" key={camp.taps} /> : <canvas ref={canvas} aria-hidden="true" className={shown ? "on" : ""} />}
      {gain && <i key={gain.n} className={gain.found ? "st-gain big" : "st-gain"} aria-hidden="true">{gain.found ? "Trouvé !" : "+1"}</i>}
      <span className="st-help-foot">{children}</span>
    </button>
  );
}
