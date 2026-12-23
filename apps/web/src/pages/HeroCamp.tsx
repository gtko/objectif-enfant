/** Dans l'onglet Héros : le camp du royaume. Le personnage du jeu travaille pendant l'absence, et on l'aide en tapotant. */
import { useEffect, useState } from "react";
import { CampPanel } from "../ui/street/CampPanel";
import { tell, useStreet } from "../ui/street/link";
import { hasSave, readSave } from "../ui/street/save";
import { findsAt } from "../ui/street/tale/camp";
import "../ui/street/recolte/recolte.css";
import "./street.css";

/** Rien ne s'affiche tant que l'on n'a pas joué au royaume sur cet appareil. */
export default function HeroCamp() {
  const [open, setOpen] = useState(false), { save } = useStreet(), finds = findsAt(save.camp, Date.now());
  useEffect(() => { tell({ save: readSave() }); }, []);
  if (!hasSave()) return null;
  return (
    <section className="h-panel" aria-label="Le camp du royaume">
      <h3>Le camp du royaume</h3>
      <p>{finds > 0 ? `Ton aventurier a rapporté ${finds} trouvaille${finds > 1 ? "s" : ""}.` : "Ton aventurier travaille pendant que tu ne joues pas."}</p>
      <button type="button" className="btn gold block" onClick={() => setOpen(true)}>{finds > 0 ? "Voir le coffre" : "L'aider"}</button>
      <a className="btn ghost block" href="/rue">Partir à l'aventure</a>
      {open && <div className="h-kingdom"><CampPanel save={save} onClose={() => setOpen(false)} /></div>}
    </section>
  );
}
