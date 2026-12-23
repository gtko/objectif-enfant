/** La forge d'Aldric : les plans de chaque région, ce qu'il manque, et le bouton pour fabriquer. */
import { buy, make, tell } from "../link";
import type { Save } from "../quest";
import { BIOME_NAMES } from "../recolte/catalogue";
import { type Good, goodOf } from "../shop";
import { canMake, hasNeeds, needsOf } from "./forge";
import { type Recipe, RECIPES } from "./recipes";

const strength = ({ power, hearts }: Good): string => (power ? `Force ${power}` : `${hearts ?? 0} cœurs de plus`);
function Plan({ recipe, save }: { recipe: Recipe; save: Save }) {
  const good = goodOf(recipe.id);
  if (!good) return null;
  const { id, name, slot } = good, mine = save.owned.includes(id), label = mine ? (save.worn[slot] === id ? "Enlever" : "Mettre") : !hasNeeds(save, recipe) ? "Il manque des choses" : save.coins < recipe.coins ? `Encore ${recipe.coins - save.coins} écus` : "Fabriquer";
  return (
    <li className={mine ? "mine" : ""}>
      <img src={`/rue/objets/${id}.webp`} alt="" width={96} height={96} loading="lazy" />
      <strong>{name}</strong>
      <small>{strength(good)} · {BIOME_NAMES[recipe.biome]}</small>
      {!mine && <span className="st-price">{recipe.coins}</span>}
      {!mine && <dl>{needsOf(save, recipe).map(({ id: need, name: what, have, want }) => <div key={need} className={have >= want ? "ok" : ""}><dt>{what}</dt><dd>{Math.min(have, want)}/{want}</dd></div>)}</dl>}
      <button type="button" className="btn gold" disabled={!mine && !canMake(save, recipe)} aria-label={`${label} : ${name}`} onClick={() => (mine ? buy(id) : make(id))}>{label}</button>
    </li>
  );
}
export function ForgePanel({ save }: { save: Save }) {
  return (
    <div className="st-shop st-forge" role="dialog" aria-label="La forge d'Aldric">
      <header>
        <h2>La forge d'Aldric</h2>
        <span className="st-price" aria-label={`${save.coins} écus`}>{save.coins}</span>
        <button type="button" className="btn" onClick={() => tell({ panel: null })}>Fermer</button>
      </header>
      <p>Bats les monstres et récolte dans chaque région, puis reviens fabriquer. Mélusine garde pour toi ce qui sert ici.</p>
      <ul>{RECIPES.map((recipe) => <Plan key={recipe.id} recipe={recipe} save={save} />)}</ul>
    </div>
  );
}
