/** L'étal de Mélusine : on achète avec les écus gagnés, on met ou on enlève ce que l'on a. */
import type { Save } from "./quest";
import { buy, sellLoot, tell } from "./link";
import { type Good, GOODS, POTIONS_MAX, worthOf } from "./shop";

/** Ce que dit le bouton d'un article, et s'il est actif. */
function offer(save: Save, good: Good): { label: string; off: boolean } {
  if (save.owned.includes(good.id)) return { label: save.worn[good.slot] === good.id ? "Enlever" : "Mettre", off: false };
  if (good.slot === "potion" && save.potions >= POTIONS_MAX) return { label: "Sac plein", off: true };
  return save.coins < good.price ? { label: `Encore ${good.price - save.coins} écus`, off: true } : { label: "Acheter", off: false };
}
function Ware({ good, save }: { good: Good; save: Save }) {
  const { label, off } = offer(save, good), mine = save.owned.includes(good.id);
  return (
    <li className={mine ? "mine" : ""}>
      <img src={`/rue/objets/${good.id}.webp`} alt="" width={96} height={96} loading="lazy" />
      <strong>{good.name}</strong>
      <small>{good.slot === "potion" ? `${good.note} · tu en as ${save.potions}` : good.note}</small>
      {!mine && <span className="st-price">{good.price}</span>}
      <button type="button" className="btn gold" disabled={off} aria-label={`${label} : ${good.name}`} onClick={() => buy(good.id)}>{label}</button>
    </li>
  );
}
export function Shop({ save }: { save: Save }) {
  const worth = worthOf(save);
  return (
    <div className="st-shop" role="dialog" aria-label="La boutique de Mélusine">
      <header>
        <h2>La boutique de Mélusine</h2>
        <span className="st-price" aria-label={`${save.coins} écus`}>{save.coins}</span>
        <button type="button" className="btn gold" disabled={!worth} onClick={sellLoot}>{worth ? `Vendre butin et poissons : ${worth} écus` : "Rien à vendre"}</button>
        <button type="button" className="btn gold" onClick={() => tell({ shop: false, panel: "chest" })}>Coffres étoilés</button>
        <button type="button" className="btn gold" onClick={() => tell({ shop: false, panel: "forge" })}>La forge</button>
        <button type="button" className="btn" onClick={() => tell({ shop: false })}>Fermer</button>
      </header>
      <ul>{GOODS.filter((good) => !good.gift || save.owned.includes(good.id)).map((good) => <Ware key={good.id} good={good} save={save} />)}</ul>
    </div>
  );
}
