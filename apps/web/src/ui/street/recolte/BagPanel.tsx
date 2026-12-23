/** Le sac et l'album : ce que l'on porte, ce que l'on a déjà trouvé, et où chercher le reste. */
import { useState } from "react";
import { type Album, type Bag, countOf, loadOf, ROOM } from "./bag";
import { BIOME_NAMES, FISH, RESOURCES, type Fish, type Resource } from "./catalogue";
import "./recolte.css";

const TABS = [{ name: "Ressources", list: RESOURCES }, { name: "Poissons", list: FISH }] as const;
interface Props { bag: Bag; album: Album; room?: number; onClose: () => void }

function Detail({ thing, best }: { thing: Resource | Fish; best: number }) {
  const known = best > 0, places = thing.biomes.map((b) => BIOME_NAMES[b]).join(", ");
  return (
    <footer>
      <strong>{known ? thing.name : "Pas encore trouvé"}</strong>
      <p>{known ? thing.note : "Pars l'explorer !"} {"size" in thing && known ? `Ton record : ${best} cm. ` : ""}Où : {places}. Niveau {thing.level}.</p>
    </footer>
  );
}
export function BagPanel({ bag, album, room = ROOM, onClose }: Props) {
  const [tab, setTab] = useState(0), [picked, setPicked] = useState(0), list: readonly (Resource | Fish)[] = TABS[tab]?.list ?? RESOURCES, shown = list[picked];
  const seen = (id: string): number => Math.max(album[id] ?? 0, countOf(bag, id) > 0 ? 1 : 0);
  return (
    <div className="st-shop rf-bag" role="dialog" aria-label="Mon sac">
      <header>
        <h2>Mon sac</h2>
        <span className="rf-load">{loadOf(bag)} sur {room}</span>
        <button type="button" className="btn" onClick={onClose}>Fermer</button>
      </header>
      <div className="rf-tabs" role="tablist">
        {TABS.map(({ name, list: all }, i) => <button key={name} type="button" role="tab" aria-selected={i === tab} onClick={() => { setTab(i); setPicked(0); }}>{name} <small>{all.filter((t) => seen(t.id)).length} sur {all.length}</small></button>)}
      </div>
      <ul>
        {list.map((thing, i) => {
          const count = countOf(bag, thing.id), known = seen(thing.id) > 0;
          return (
            <li key={thing.id}>
              <button type="button" className={known ? "" : "rf-unknown"} aria-pressed={i === picked} aria-label={known ? `${thing.name} : ${count}` : "Pas encore trouvé"} onClick={() => setPicked(i)}>
                <img src={`/rue/objets/${thing.id}.webp`} alt="" width={96} height={96} loading="lazy" />
                {count > 0 && <b>{count}</b>}
              </button>
            </li>
          );
        })}
      </ul>
      {shown && <Detail thing={shown} best={seen(shown.id)} />}
    </div>
  );
}
