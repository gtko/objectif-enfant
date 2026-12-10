import { useEffect, useState, type KeyboardEvent } from "react";
import { api, assetUrl } from "../data/api";
import type { Child, PointEvent, Reward } from "../data/types";
import { artValue } from "../ui/art";
import { Art, Avatar, buzz, Coin, ColorPicker, EmojiPicker, EmptyState, Modal, Ring } from "../ui/components";
import { countdown, pointsValue } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import { KidPanel } from "./KidPanel";

interface KidsTabProps { ctx: ParentCtx; parentName?: string; onShop?: () => void }

export function KidsTab({ ctx, parentName = "", onShop }: KidsTabProps) {
  const { children, family } = ctx.data;
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const open = children.find((c) => c.id === openId);

  if (open) return <KidPanel ctx={ctx} child={open} onBack={() => setOpenId(null)} />;

  const modal = adding && <AddChild ctx={ctx} onClose={() => setAdding(false)} />;
  if (children.length === 0) {
    return (
      <div className="card">
        <EmptyState pose="wave" title="Ajoute ton premier enfant"
          text={`Chaque semaine il reçoit ${family.weeklyPoints} points. Chaque règle oubliée lui en retire.`}
          action={{ label: "Ajouter un enfant", onClick: () => setAdding(true) }} />
        {modal}
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 24 }}>
      <DashHero ctx={ctx} parentName={parentName} />
      <div className="p-dash">
        <section className="p-kids" aria-label="Enfants">
          {children.map((c) => <KidCard key={c.id} child={c} ctx={ctx} onOpen={() => setOpenId(c.id)} />)}
          <button className="btn dashed p-add" onClick={() => setAdding(true)}>
            <Art value={artValue("av-fox")} size={48} />Ajouter un enfant
          </button>
        </section>
        <FamilyAside ctx={ctx} onShop={onShop} />
      </div>
      {modal}
    </div>
  );
}

/** Bandeau sombre : Pépite, compte à rebours du bilan et totaux de la famille. */
function DashHero({ ctx, parentName }: { ctx: ParentCtx; parentName: string }) {
  const weeks = ctx.data.children.flatMap((c) => (c.week ? [c.week] : []));
  const endAt = weeks.length > 0 ? Math.min(...weeks.map((w) => w.endAt)) : null;
  const kept = weeks.reduce((s, w) => s + w.score, 0);
  const max = weeks.reduce((s, w) => s + w.max, 0);
  const wallets = ctx.data.children.reduce((s, c) => s + c.wallet, 0);
  return (
    <section className="p-hero">
      <Art value={artValue("mascot-coins")} size={132} className="p-hero-mascot mascot-img" />
      <div className="p-hero-text">
        <span className="p-eyebrow">Bonjour {parentName}</span>
        <h1>{endAt === null ? "Votre semaine commence" : `Bilan de la semaine dans ${countdown(endAt)}`}</h1>
        <p>Pépite versera les points restants dans les cagnottes.</p>
      </div>
      <div className="p-stats">
        {max > 0 && <div className="p-stat"><b>{kept} / {max}</b><span>points gardés</span></div>}
        <div className="p-stat"><b className="gold">{wallets} pts</b><span>dans les cagnottes</span></div>
      </div>
    </section>
  );
}

/** Dernière action non annulée d'un enfant, rechargée quand sa cagnotte ou son score bouge. */
/** undefined = pas encore chargé ou en erreur : on n'affiche rien plutôt qu'un « aucune action » trompeur. */
function useLastEvent(child: Child): PointEvent | null | undefined {
  const [last, setLast] = useState<PointEvent | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    api.child(child.id)
      .then((r) => { if (alive) setLast(r.events.find((e) => !e.undone) ?? null); })
      .catch(() => { if (alive) setLast(undefined); });
    return () => { alive = false; };
  }, [child.id, child.wallet, child.week?.score]);
  return last;
}

const QUICK = {
  penalty: { kind: "penalty", points: 1, label: "Point retiré", emoji: "😬" },
  bonus: { kind: "bonus", points: 1, label: "Bravo", emoji: "🌟" },
} as const;

function KidCard({ child, ctx, onOpen }: { child: Child; ctx: ParentCtx; onOpen: () => void }) {
  const week = child.week;
  const last = useLastEvent(child);
  const onKey = (e: KeyboardEvent) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onOpen(); }
  };
  return (
    <article className="card clickable p-kid" tabIndex={0} aria-label={`Fiche de ${child.name}`} onClick={onOpen} onKeyDown={onKey}>
      <div className="p-kid-top">
        <Avatar child={child} size={72} />
        <div className="p-kid-id">
          <h2>{child.name}</h2>
          <Coin value={`${child.wallet} pts · ${pointsValue(child.wallet, ctx.data.family)}`} />
        </div>
        {week && (
          <div className="p-ring" role="img" aria-label={`${week.score} sur ${week.max}`}>
            <Ring value={week.score} max={week.max} size={80} color={child.color} />
          </div>
        )}
      </div>
      <LastAction event={last} />
      <QuickActions ctx={ctx} child={child} />
    </article>
  );
}

function LastAction({ event }: { event: PointEvent | null | undefined }) {
  if (event === undefined) return null;
  if (!event) return <div className="p-last muted">Aucune action récente</div>;
  const tone = event.delta < 0 ? "minus" : "plus";
  return (
    <div className={`p-last ${tone}`}>
      <Art value={event.emoji} size={32} />
      <span className="t">{event.label}</span>
      <b className={tone}>{event.delta > 0 ? "+" : ""}{event.delta}</b>
    </div>
  );
}

function QuickActions({ ctx, child }: { ctx: ParentCtx; child: Child }) {
  const [busy, setBusy] = useState(false);
  const week = child.week;
  async function quick(kind: keyof typeof QUICK) {
    setBusy(true);
    buzz(kind === "penalty" ? 60 : 25);
    try {
      const res = await api.tap(child.id, { ...QUICK[kind] });
      await ctx.reload();
      ctx.toast(`${QUICK[kind].label} · ${res.event.delta > 0 ? "+" : ""}${res.event.delta} pour ${child.name}`, {
        label: "Annuler",
        run: () => void api.undo(res.event.id).then(ctx.reload).catch(ctx.fail),
      });
    } catch (e) {
      ctx.fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="p-quick" onClick={(e) => e.stopPropagation()}>
      <button className="btn coral" disabled={busy || week?.score === 0} onClick={() => void quick("penalty")}>− 1 point</button>
      <button className="btn mint" disabled={busy || (week ? week.score >= week.max : false)} onClick={() => void quick("bonus")}>+ Bravo</button>
    </div>
  );
}

/** Colonne de droite : aperçu de la boutique (données déjà chargées) et astuce sur la valeur d'un point. */
function FamilyAside({ ctx, onShop }: { ctx: ParentCtx; onShop?: () => void }) {
  const { family, rewards } = ctx.data;
  const top = rewards.filter((r) => r.active).sort((a, b) => a.sort - b.sort).slice(0, 3);
  return (
    <aside className="p-aside">
      <section className="card p-shop" aria-label="Boutique de la famille">
        <h3>Boutique de la famille</h3>
        {top.length === 0 && <p className="muted small">Aucune récompense pour l'instant.</p>}
        {top.map((r) => <ShopItem key={r.id} reward={r} ctx={ctx} />)}
        {onShop && <button className="p-link" onClick={onShop}>Gérer la boutique →</button>}
      </section>
      <section className="p-tip">
        <Art value={artValue("mascot-think")} size={72} />
        <p>
          Astuce : 1 point vaut {pointsValue(1, family)}. {family.weeklyPoints} points par semaine,
          c'est {pointsValue(family.weeklyPoints, family)} à dépenser.
        </p>
      </section>
    </aside>
  );
}

function ShopItem({ reward, ctx }: { reward: Reward; ctx: ParentCtx }) {
  const img = assetUrl(reward.imageUrl);
  return (
    <div className="p-shop-item">
      <span className="p-thumb">{img ? <img src={img} alt="" /> : <Art value={reward.emoji} size={40} />}</span>
      <div className="t">
        <div>{reward.title}</div>
        <div className="muted small">≈ {pointsValue(reward.costPoints, ctx.data.family)}</div>
      </div>
      <span className="cost">{reward.costPoints} pts</span>
    </div>
  );
}

function AddChild({ ctx, onClose }: { ctx: ParentCtx; onClose: () => void }) {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🦊");
  const [color, setColor] = useState("#ff8a3d");
  const save = async () => {
    try {
      await api.addChild({ name, emoji, color });
      await ctx.reload();
      ctx.toast(`Bienvenue ${name} !`);
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title="Nouvel enfant" onClose={onClose}>
      <div className="row" style={{ justifyContent: "center" }}><Avatar child={{ name, emoji, color, avatarUrl: null }} size={90} /></div>
      <label className="field">Prénom<input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
      <div className="field">Son animal<EmojiPicker value={emoji} onChange={setEmoji} kind="avatar" /></div>
      <div className="field">Sa couleur<ColorPicker value={color} onChange={setColor} /></div>
      <button className="btn" disabled={!name.trim()} onClick={save}>Ajouter</button>
    </Modal>
  );
}
