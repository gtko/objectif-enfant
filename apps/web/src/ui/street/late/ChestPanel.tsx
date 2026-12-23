/** Les coffres étoilés à l'écran : le prix, les chances, ce qu'il reste à trouver, et le choix offert par la poussière d'étoile. */
import { useState } from "react";
import { openSurprise, tell, wishFor } from "../link";
import type { Save } from "../quest";
import { canOpen, CHEST_PRICE, type Find, missing, RARE, SURE, SURPRISES, WISH } from "./chest";

const percent = (share: number): string => `${Math.round(share * 100)} %`;
function Found({ find, onClose }: { find: Find; onClose: () => void }) {
  return (
    <div className={`st-find ${find.good.chest}`} role="status">
      <img src={`/rue/objets/${find.good.id}.webp`} alt="" width={160} height={160} />
      <strong>{find.good.name}</strong>
      <p>{find.dust ? `Tu l'as déjà : ${find.dust} poussière${find.dust > 1 ? "s" : ""} d'étoile en échange` : find.good.chest === "rare" ? "Un objet rare ! Tu le portes déjà." : "Nouveau ! Tu le portes déjà."}</p>
      <button type="button" className="btn gold" onClick={onClose}>Super !</button>
    </div>
  );
}
export function ChestPanel({ save }: { save: Save }) {
  const [find, setFind] = useState<Find | null>(null), left = missing(save), rich = save.dust >= WISH;
  return (
    <div className="st-shop st-chest" role="dialog" aria-label="Les coffres étoilés">
      <header>
        <h2>Les coffres étoilés</h2>
        <span className="st-price" aria-label={`${save.coins} écus`}>{save.coins}</span>
        <button type="button" className="btn" onClick={() => tell({ panel: null })}>Fermer</button>
      </header>
      {find ? <Found find={find} onClose={() => setFind(null)} /> : (
        <>
          <p>Objet simple : {percent(1 - RARE)}. Objet rare : {percent(RARE)}, et certain au plus tard dans {SURE - save.dry} coffre{SURE - save.dry > 1 ? "s" : ""}. Poussière d'étoile : {save.dust} sur {WISH}{rich ? ". Choisis l'objet que tu veux !" : ", puis tu choisis ton objet."}</p>
          <ul>
            {SURPRISES.map((good) => {
              const mine = !left.includes(good);
              return (
                <li key={good.id} className={mine ? "mine" : good.chest}>
                  <img src={`/rue/objets/${good.id}.webp`} alt="" width={96} height={96} loading="lazy" />
                  <strong>{good.name}</strong>
                  <small>{mine ? "Dans ton armoire, chez Mélusine" : good.chest === "rare" ? "Rare" : "Simple"}</small>
                  {!mine && rich && <button type="button" className="btn gold" aria-label={`Choisir : ${good.name}`} onClick={() => wishFor(good.id)}>Choisir</button>}
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn gold" disabled={!canOpen(save)} onClick={() => setFind(openSurprise())}>{!left.length ? "Tu as tout trouvé !" : save.coins < CHEST_PRICE ? `Encore ${CHEST_PRICE - save.coins} écus` : `Ouvrir un coffre : ${CHEST_PRICE} écus`}</button>
        </>
      )}
    </div>
  );
}
