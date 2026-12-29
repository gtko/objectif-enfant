import { useEffect, useState, type KeyboardEvent } from "react";
import { dayClosed, pointsPerWeek } from "@objectif-enfant/core";
import { api, assetUrl, type SettledChild } from "../data/api";
import type { Child, PointEvent, Reward } from "../data/types";
import { artValue, kidTint } from "../ui/art";
import { Art, Avatar, buzz, celebrate, Coin, ColorPicker, EmojiPicker, EmptyState, Modal } from "../ui/components";
import { claimsPillText } from "../ui/auto";
import { KidPlanet, Planet } from "../ui/Space";
import { countdown, plural, pointsValue, priceOf, rhythmWords } from "../ui/format";
import { deltaLabel, deltaTone, methodWords, tapText } from "../ui/positive";
import { BonusPoints, cappedText } from "./BonusPoints";
import { claimsOf } from "./Claims";
import type { ParentCtx } from "./ParentApp";
import { JokerPill, KidPanel } from "./KidPanel";
import { isPaused, PresenceToggle } from "./Presence";
import { ReopenDay } from "./ReopenDay";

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
          text={methodWords(family).intro}
          action={{ label: "Ajouter un enfant", onClick: () => setAdding(true) }} />
        {modal}
      </div>
    );
  }

  return (
    <div className="p-dashboard">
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

/** En plein ciel : Pépite sur sa planète, compte à rebours du bilan et totaux de la famille. */
function DashHero({ ctx, parentName }: { ctx: ParentCtx; parentName: string }) {
  const weeks = ctx.data.children.flatMap((c) => (c.week ? [c.week] : []));
  const endAt = weeks.length > 0 ? Math.min(...weeks.map((w) => w.endAt)) : null;
  const kept = weeks.reduce((s, w) => s + w.score, 0);
  const max = weeks.reduce((s, w) => s + w.max, 0);
  const wallets = ctx.data.children.reduce((s, c) => s + c.wallet, 0);
  const { family } = ctx.data;
  const words = rhythmWords(family);
  const said = methodWords(family);
  // Rythme quotidien : une fois la journée validée, plus rien à valider avant le lendemain matin (la nuit compte avec la veille).
  const calendar = { timeZone: family.timezone, days: family.settleDays, hour: family.settleHour };
  const open = ctx.data.children.flatMap((c) => (c.week ? [{ open: c.week.endAt, last: c.lastWeek?.endAt ?? null }] : []));
  const validated = words.daily && open.length > 0 && open.every((ends) => dayClosed(ends, Date.now(), calendar));
  const title = validated ? "Journée validée, à demain !" : `Bilan de la ${words.period} dans ${countdown(endAt ?? 0)}`;
  return (
    <section className="p-hero">
      <div className="p-hero-mascot"><Planet color="#FF9A4D" ring /><Art value={artValue("mascot-coins")} size={150} className="mascot-img" /></div>
      <div className="p-hero-text">
        <span className="p-eyebrow">Bonjour {parentName}</span>
        <h1>{endAt === null ? `Votre ${words.period} commence` : title}</h1>
        <p>{validated ? "Les points sont dans les cagnottes, une nouvelle journée a commencé. Un oubli ? Rouvre la journée, puis valide-la de nouveau." : `Pépite versera les ${said.atBilan} dans les cagnottes.`}</p>
        {words.daily && weeks.length > 0 && !validated && <ValidateDay ctx={ctx} />}
        {validated && <ReopenDay ctx={ctx} />}
      </div>
      <div className="p-stats">
        {max > 0 && <div className="p-stat"><b>{kept} / {max}</b><span>{said.kept}</span></div>}
        <div className="p-stat"><b className="gold">{wallets} pts</b><span>dans les cagnottes</span></div>
      </div>
    </section>
  );
}

/** « Journée validée : Léo +8, Mia +10 ». */
export function validatedText(results: SettledChild[], children: Pick<Child, "id" | "name">[]): string {
  const parts = results.map((r) => `${children.find((c) => c.id === r.childId)?.name ?? "?"} +${r.earned}`);
  return parts.length > 0 ? `Journée validée : ${parts.join(", ")}` : "Journée déjà validée";
}

/** Rythme quotidien : le parent valide la journée avec l'enfant sans attendre l'heure automatique, une fois par jour. */
function ValidateDay({ ctx }: { ctx: ParentCtx }) {
  const { children } = ctx.data;
  const [busy, setBusy] = useState(false);
  const validate = async () => {
    if (!window.confirm("Valider la journée ? Les points restants vont dans les cagnottes et la journée suivante commence.")) return;
    setBusy(true);
    try {
      const r = await api.settleNow();
      await ctx.reload();
      if (r.settled > 0) celebrate();
      ctx.toast(validatedText(r.results, children));
    } catch (e) {
      ctx.fail(e);
    } finally {
      setBusy(false);
    }
  };
  return <button className="btn gold p-validate" disabled={busy} onClick={() => void validate()}>Valider la journée</button>;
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
  }, [child.id, child.wallet, child.week?.score, child.week?.jokers?.left]);
  return last;
}

const QUICK = {
  penalty: { kind: "penalty", label: "Point retiré", emoji: "😬" },
  joker: { kind: "penalty", label: "Règle oubliée", emoji: "😬" },
  bonus: { kind: "bonus", label: "Bravo", emoji: "🌟" },
} as const;

function KidCard({ child, ctx, onOpen }: { child: Child; ctx: ParentCtx; onOpen: () => void }) {
  const week = child.week;
  const last = useLastEvent(child);
  const onKey = (e: KeyboardEvent) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onOpen(); }
  };
  return (
    <article className="card clickable p-kid" tabIndex={0} style={kidTint(child.color)} aria-label={`Fiche de ${child.name}`} onClick={onOpen} onKeyDown={onKey}>
      <div className="p-kid-top">
        <KidPlanet child={child} score={week && !week.paused ? { value: week.score, max: week.max } : null} size={136} />
        <div className="p-kid-id">
          <h2>{child.name}</h2>
          {week && !week.paused && <span className="p-score" aria-hidden="true">{week.score}<small> / {week.max}</small></span>}
          <Coin value={`${child.wallet} pts · ${pointsValue(child.wallet, ctx.data.family)}`} />
        </div>
      </div>
      <LastAction event={last} jokers={ctx.data.family.jokers} />
      <JokerPill week={week} />
      <ClaimsPill count={claimsOf(ctx.data.claims, child.id).length} auto={ctx.data.family.autoClaims} />
      {!isPaused(child) && <QuickActions ctx={ctx} child={child} />}
      <PresenceToggle ctx={ctx} child={child} />
    </article>
  );
}

/** « 2 missions à valider » : l'enfant a coché des missions sur sa tablette, la fiche permet de les valider avec lui. */
function ClaimsPill({ count, auto }: { count: number; auto: boolean }) {
  if (count === 0) return null;
  return <span className="pill gold p-todo">{claimsPillText(count, auto)}</span>;
}

function LastAction({ event, jokers }: { event: PointEvent | null | undefined; jokers: number }) {
  if (event === undefined) return null;
  if (!event) return <div className="p-last muted">Aucune action récente</div>;
  const tone = deltaTone(event);
  return (
    <div className={`p-last ${tone}`}>
      <Art value={event.emoji} size={32} />
      <span className="t">{event.label}</span>
      <b className={tone}>{deltaLabel(event, jokers)}</b>
    </div>
  );
}

function QuickActions({ ctx, child }: { ctx: ParentCtx; child: Child }) {
  const [busy, setBusy] = useState(false);
  const week = child.week;
  // méthode positive : le bouton rouge note une règle oubliée (un joker), il reste donc possible à zéro point
  const jokers = week?.jokers;
  async function quick(kind: keyof typeof QUICK, points = 1) {
    setBusy(true);
    buzz(kind === "bonus" ? 25 : 60);
    try {
      const res = await api.tap(child.id, { ...QUICK[kind], points });
      await ctx.reload();
      ctx.toast(tapText(QUICK[kind].label, res.event, { name: child.name, jokers }) + cappedText(points, res.event), {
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
      <span className="p-bonus-title"><Art value={artValue("bh-star")} size={24} />Bravo !</span>
      <BonusPoints label={`Bravo à ${child.name}`} disabled={busy || (week ? week.score >= week.max : false)} onPick={(n) => void quick("bonus", n)} />
      {jokers
        ? <button className="btn coral" disabled={busy} aria-label="Règle oubliée" onClick={() => void quick("joker")}>{jokers.total > 0 ? "− 1 joker" : "Règle oubliée"}</button>
        : <button className="btn coral" disabled={busy || week?.score === 0} onClick={() => void quick("penalty")}>− 1 point</button>}
    </div>
  );
}

/** Colonne de droite : aperçu de la boutique (données déjà chargées) et astuce sur la valeur d'un point. */
function FamilyAside({ ctx, onShop }: { ctx: ParentCtx; onShop?: () => void }) {
  const { family, rewards } = ctx.data;
  const words = rhythmWords(family);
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
          Astuce : 1 point vaut {pointsValue(1, family)}. {family.periodPoints} points {words.per},
          c'est {pointsValue(family.periodPoints, family)} à dépenser{words.daily && `, soit ${pointsValue(pointsPerWeek(family), family)} par semaine`}.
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
        <div className="muted small">≈ {pointsValue(priceOf(reward), ctx.data.family)}{reward.boostPercent > 0 && ` · coup de pouce −${reward.boostPercent} %`}</div>
      </div>
      <span className="cost">{priceOf(reward)} pts</span>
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
