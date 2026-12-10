import { useState } from "react";
import type { Child, Pot } from "../data/types";
import { Art, Bar, Coin, Modal } from "../ui/components";
import { giftChoices, plural, potStatus, teamText } from "../ui/format";

/** Ce que la tablette annonce quand la cagnotte commune a bougé sans l'enfant : objectif atteint, ou bonus d'équipe gagné. */
export function potNews(before: Pot | null, after: Pot | null): string | null {
  if (!before || !after || before.id !== after.id) return null;
  if (after.status === "reached" && before.status === "active") return `La cagnotte de la famille est pleine : ${after.title} !`;
  const team = after.teamPoints - before.teamPoints;
  return team > 0 ? `Bravo l'équipe ! +${plural(team, "point")} dans la cagnotte de la famille.` : null;
}

/** Le mot de remerciement après un versement. */
export function givenText(given: number, pot: Pot | null): string {
  return pot?.status === "reached" ? "La cagnotte de la famille est pleine, bravo à tous !" : `Merci ! +${plural(given, "point")} dans la cagnotte de la famille.`;
}

interface KidPotProps { pot: Pot | null; child: Child; period: string; onGive: (points: number) => Promise<void> }

/** La cagnotte de la famille sur la tablette : la jauge du projet commun, la part de l'enfant, et le bouton pour participer. */
export function KidPot({ pot, child, period, onGive }: KidPotProps) {
  const [open, setOpen] = useState(false);
  if (!pot) return null;
  const mine = pot.shares.find((s) => s.childId === child.id)?.points ?? 0;
  const choices = pot.status === "active" ? giftChoices(child.wallet, pot.target - pot.saved) : [];
  return (
    <section className={`k-pot${pot.status === "reached" ? " full" : ""}`} aria-label="La cagnotte de la famille">
      <Art value={pot.emoji} size={72} />
      <div className="k-pot-text">
        <span className="k-goal-eyebrow">La cagnotte de la famille</span>
        <span className="k-goal-title">{pot.title}</span>
        <Bar value={pot.saved} max={pot.target} />
        <span className="k-goal-count"><b>{pot.saved}</b> / {pot.target} pts · {potStatus(pot)}</span>
        {mine > 0 && <span className="k-pot-mine">Tu as mis {plural(mine, "point")}.</span>}
        {pot.teamBonus > 0 && pot.status === "active" && <span className="k-pot-team">Bonus d'équipe : {teamText(pot.teamBonus, period)}.</span>}
      </div>
      {pot.status === "active" && (
        <button className="btn sun" disabled={choices.length === 0} onClick={() => setOpen(true)}>
          {choices.length === 0 ? "Gagne des points pour participer" : "Je participe"}
        </button>
      )}
      {open && <GiveModal pot={pot} child={child} choices={choices} onClose={() => setOpen(false)} onGive={onGive} />}
    </section>
  );
}

function GiveModal({ pot, child, choices, onClose, onGive }: { pot: Pot; child: Child; choices: number[]; onClose: () => void; onGive: (points: number) => Promise<void> }) {
  const [points, setPoints] = useState(choices[0] ?? 0);
  const [busy, setBusy] = useState(false);
  const give = async () => {
    setBusy(true);
    await onGive(points);
    onClose();
  };
  return (
    <Modal title={`Je participe : ${pot.title}`} onClose={onClose}>
      <div className="k-buy-pic"><Art value={pot.emoji} size={120} /></div>
      <p className="muted">Tu donnes des points de ta cagnotte pour le projet de toute la famille.</p>
      <div className="k-buy-row"><span>Ta cagnotte</span><Coin value={`${child.wallet} pts`} /></div>
      <div className="k-buy-row"><span>Il manque</span><span>{plural(pot.target - pot.saved, "pt")}</span></div>
      <div className="k-gifts" role="group" aria-label="Combien de points">
        {choices.map((n) => <button type="button" key={n} className={`btn small ${n === points ? "sun" : "ghost"}`} aria-pressed={n === points} onClick={() => setPoints(n)}>{n}</button>)}
      </div>
      <button className="btn mint block" disabled={busy || points === 0} onClick={() => void give()}>Je mets {plural(points, "point")}</button>
    </Modal>
  );
}
