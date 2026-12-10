import type { Child } from "../data/types";
import { artValue } from "../ui/art";
import { Art, Bar, Modal } from "../ui/components";
import { badgeViews, levelView, type BadgeView } from "../ui/progress";

/** Pastille du niveau sous le prénom : un appui ouvre la progression et les badges. */
export function LevelChip({ child, onOpen }: { child: Child; onOpen: () => void }) {
  const v = levelView(child.progress);
  return (
    <button type="button" className="k-level" onClick={onOpen} aria-label={`Niveau ${v.level}, ${v.name} : voir ma progression`}>
      <Art value={artValue("bh-star")} size={22} />
      <span className="k-level-name">Niv. {v.level} · {v.name}</span>
      <Bar value={v.into} max={v.span} />
    </button>
  );
}

function BadgeTile({ badge }: { badge: BadgeView }) {
  return (
    <li className={`k-badge${badge.earned ? " earned" : ""}`}>
      <Art value={badge.art} size={56} />
      <span className="k-badge-title">{badge.title}</span>
      <span className="k-badge-how">{badge.earned ? "Gagné !" : `${badge.how} (${badge.value} / ${badge.goal})`}</span>
    </li>
  );
}

/** Ma progression : le niveau, l'expérience qui ne baisse jamais et les badges gagnés pour toujours. */
export function ProgressModal({ child, period, onClose }: { child: Child; period: string; onClose: () => void }) {
  const v = levelView(child.progress);
  const badges = badgeViews(child.progress, period);
  const earned = badges.filter((b) => b.earned).length;
  return (
    <Modal title="Ma progression" onClose={onClose}>
      <div className="k-prog-level">
        <span className="k-prog-num" aria-hidden="true">{v.level}</span>
        <div className="k-prog-text">
          <span className="k-prog-name">Niveau {v.level} · {v.name}</span>
          <Bar value={v.into} max={v.span} />
          <span className="muted small">{v.xp} points gagnés en tout · encore {v.left} pour le niveau {v.level + 1}</span>
        </div>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Ton niveau et tes badges ne baissent jamais, même quand tu dépenses ta cagnotte.</p>
      <h3 className="k-prog-title">Mes badges <span className="k-tier-hint">{earned} sur {badges.length}</span></h3>
      <ul className="k-badges">
        {badges.map((b) => <BadgeTile key={b.key} badge={b} />)}
      </ul>
    </Modal>
  );
}
