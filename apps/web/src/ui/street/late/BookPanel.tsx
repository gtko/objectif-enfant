/** Le livre du héros : revoir les cinématiques, et la collection des bêtes rencontrées. */
import { useState } from "react";
import { type SpeciesId, speciesOf } from "../bestiaire/species";
import { replay, tell } from "../link";
import type { Save } from "../quest";
import { BIOME_NAMES } from "../recolte/catalogue";
import { SkillList } from "../skills/SkillList";
import { beastsOf, storyOf } from "./book";

const TABS = ["Histoire", "Monstres", "Animaux", "Techniques"] as const;
function Story({ save }: { save: Save }) {
  const chapters = storyOf(save);
  if (!chapters.length) return <p>Ton histoire va bientôt commencer.</p>;
  return (
    <ol>
      {chapters.map(({ name, pages }, i) => (
        <li key={name}>
          <h3>Chapitre {i + 1} : {name}</h3>
          {pages.map(({ id, title }) => <button key={id} type="button" className="btn" aria-label={`Revoir : ${title}`} onClick={() => replay(id)}>▶ {title}</button>)}
        </li>
      ))}
    </ol>
  );
}
function Beasts({ save: { beaten, golds }, animals }: { save: Save; animals: boolean }) {
  const list = beastsOf(animals), [picked, setPicked] = useState<SpeciesId | null>(null), { name, biomes, level } = speciesOf(picked ?? "slime"), count = picked ? (beaten[picked] ?? 0) : 0, where = biomes.map((b) => BIOME_NAMES[b]).join(", ");
  return (
    <>
      <ul>
        {list.map((id) => {
          const known = (beaten[id] ?? 0) > 0;
          return <li key={id}><button type="button" className={known ? "" : "rf-unknown"} aria-pressed={picked === id} aria-label={known ? speciesOf(id).name : "Pas encore rencontré"} onClick={() => setPicked(id)}><img src={`/rue/betes/${id}.webp`} alt="" width={96} height={96} loading="lazy" />{known && <b>{beaten[id]}</b>}{golds[id] && <i>★</i>}</button></li>;
        })}
      </ul>
      <footer><p>{!picked ? `${list.filter((id) => beaten[id]).length} sur ${list.length}. Touche une image. Les bêtes dorées, très rares, laissent une étoile.` : `${count ? `${name} : ${count} ${animals ? "prise" : "victoire"}${count > 1 ? "s" : ""}` : "Pas encore rencontré"}. Où : ${where}. Niveau ${level}.`}</p></footer>
    </>
  );
}
export function BookPanel({ save }: { save: Save }) {
  const [tab, setTab] = useState(0);
  return (
    <div className={`st-shop st-book${tab === 1 || tab === 2 ? " rf-bag" : ""}`} role="dialog" aria-label="Le livre du héros">
      <header><h2>Le livre du héros</h2><button type="button" className="btn" onClick={() => tell({ panel: null })}>Fermer</button></header>
      <div className="rf-tabs" role="tablist">{TABS.map((name, i) => <button key={name} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)}>{name}</button>)}</div>
      {tab === 0 ? <Story save={save} /> : tab === 3 ? <SkillList save={save} /> : <Beasts key={tab} save={save} animals={tab === 2} />}
    </div>
  );
}
