import { useCallback, useEffect, useState } from "react";
import { api } from "../data/api";
import type { Behavior, Child, PointEvent } from "../data/types";
import { artLabel, artValue, kidTint } from "../ui/art";
import { Art, Avatar, buzz, Coin, ColorPicker, EmojiPicker, Modal } from "../ui/components";
import { KidPlanet } from "../ui/Space";
import { capitalize, countdown, plural, pointsValue, rhythmWords } from "../ui/format";
import { jokerPill, ruleCost, tapText } from "../ui/positive";
import { earnedKeys, levelLabel } from "../ui/progress";
import { BonusPoints, cappedText } from "./BonusPoints";
import { ClaimsCard } from "./Claims";
import type { ParentCtx } from "./ParentApp";
import { isPaused, PresenceToggle } from "./Presence";
import { SurpriseButton, SurpriseModal } from "./Surprise";
import { Timeline } from "./Timeline";

export function KidPanel({ ctx, child, onBack }: { ctx: ParentCtx; child: Child; onBack: () => void }) {
  const [events, setEvents] = useState<PointEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Tool | null>(null);
  const loadEvents = useCallback(async () => setEvents((await api.child(child.id)).events), [child.id]);
  useEffect(() => { void loadEvents(); }, [loadEvents, child.wallet, child.week?.score, child.week?.jokers?.left]);

  const active = ctx.data.behaviors.filter((b) => b.active);
  const week = child.week;
  const refresh = () => Promise.all([ctx.reload(), loadEvents()]);

  /** `points` : montant choisi pour une bonne action ; absent, c'est celui réglé dans l'onglet Règles. */
  async function tap(b: Behavior, points?: number) {
    setBusy(true);
    buzz(b.kind === "rule" ? 60 : 25);
    try {
      const res = await api.tap(child.id, { behaviorId: b.id, ...(points === undefined ? {} : { points }) });
      await refresh();
      ctx.toast(tapText(b.title || artLabel(b.emoji), res.event, { name: child.name, jokers: week?.jokers }) + cappedText(points ?? b.points, res.event), {
        label: "Annuler",
        run: () => void api.undo(res.event.id).then(refresh).catch(ctx.fail),
      });
    } catch (e) {
      ctx.fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function undo(ev: PointEvent) {
    try {
      await api.undo(ev.id);
      await refresh();
      ctx.toast(`Annulé : ${ev.label}`);
    } catch (e) {
      ctx.fail(e);
    }
  }

  return (
    <div className="stack">
      <button className="btn ghost small p-back" onClick={onBack}>← Tous les enfants</button>
      <KidHero ctx={ctx} child={child} />
      <div className="split">
        <div className="stack">
          <ClaimsCard ctx={ctx} child={child} onDone={loadEvents} />
          <PresenceToggle ctx={ctx} child={child} onDone={loadEvents} />
          <Taps ctx={ctx} child={child} items={active} busy={busy} onTap={tap} />
          <SurpriseButton child={child} onOpen={() => setModal("surprise")} />
          <PanelTools onOpen={setModal} />
        </div>
        <section className="card stack" aria-label="Historique">
          <h2>Historique</h2>
          <Timeline events={events} onUndo={(ev) => void undo(ev)} openWeekId={week?.id ?? null} jokers={ctx.data.family.jokers} />
        </section>
      </div>

      <PanelModals ctx={ctx} child={child} modal={modal} onClose={() => setModal(null)} onDone={loadEvents} onBack={onBack} />
    </div>
  );
}

type Tool = "code" | "custom" | "edit" | "history" | "surprise" | "wallet";

interface PanelModalsProps { ctx: ParentCtx; child: Child; modal: Tool | null; onClose: () => void; onDone: () => Promise<void>; onBack: () => void }

/** La fenêtre ouverte depuis la fiche (une seule à la fois). */
function PanelModals({ ctx, child, modal, onClose, onDone, onBack }: PanelModalsProps) {
  const base = { ctx, child, onClose };
  if (modal === "code") return <PairingModal {...base} />;
  if (modal === "custom") return <CustomModal {...base} onDone={onDone} />;
  if (modal === "surprise") return <SurpriseModal {...base} onDone={onDone} />;
  if (modal === "wallet") return <WalletModal {...base} />;
  if (modal === "history") return <HistoryModal {...base} onDone={onDone} />;
  if (modal === "edit") return <EditModal {...base} onRemoved={onBack} />;
  return null;
}

function KidHero({ ctx, child }: { ctx: ParentCtx; child: Child }) {
  const week = child.week;
  const words = rhythmWords(ctx.data.family);
  return (
    <div className="p-kid-hero" style={kidTint(child.color)}>
      <KidPlanet child={child} score={week && !week.paused ? { value: week.score, max: week.max } : null} size={176} />
      <div className="p-kid-id" style={{ flex: 1 }}>
        <h1>{child.name}</h1>
        <Coin value={`Cagnotte : ${child.wallet} pts ≈ ${pointsValue(child.wallet, ctx.data.family)}`} />
        <span className="pill p-level">{levelLabel(child.progress)} · {plural(earnedKeys(child.progress).length, "badge")}</span>
        <JokerPill week={week} />
        {week && <span className="muted small">{week.paused ? `${capitalize(words.period)} en pause` : `Bilan de la ${words.period} dans ${countdown(week.endAt)}`}</span>}
      </div>
      {week && !week.paused && (
        <span className="p-score big" aria-hidden="true">{week.score}<small> / {week.max}</small><em>{words.now}</em></span>
      )}
    </div>
  );
}

type OnTap = (b: Behavior, points?: number) => Promise<void>;
interface TapsProps { ctx: ParentCtx; child: Child; items: Behavior[]; busy: boolean; onTap: OnTap }

/** « Jokers : 2 / 3 » : le compteur de la méthode positive, absent en méthode classique. */
export function JokerPill({ week }: { week: Child["week"] }) {
  const text = jokerPill(week?.jokers);
  return text ? <span className={`pill p-jokers${week?.jokers?.left === 0 ? " out" : ""}`}>{text}</span> : null;
}

/**
 * Les deux rangées de tuiles (règles, bonnes actions), bloquées aux bornes de la période ou quand elle est en pause.
 * En méthode positive une règle oubliée ne retire pas de point : elle reste donc possible à zéro.
 */
function Taps({ ctx, child, items, busy, onTap }: TapsProps) {
  const week = child.week;
  const full = week ? week.score >= week.max : false;
  const jokers = week?.jokers;
  const noRule = !jokers && week?.score === 0;
  return (
    <>
      <TapSection kind="rule" title={jokers ? "Règle oubliée" : "Règle pas respectée"} art="mascot-sad" items={items} disabled={busy || noRule}
        cost={jokers ? ruleCost(jokers) : undefined} onTap={onTap} />
      <TapSection kind="bonus" title="Bonne action" art="bh-star" items={items} disabled={busy || full} onTap={onTap} />
      {week && full && !isPaused(child) && (
        <div className="pill gold p-cap"><Art value={artValue("mascot-cheer")} size={28} />Plafond de {week.max} points atteint {rhythmWords(ctx.data.family).now}</div>
      )}
    </>
  );
}

interface TapSectionProps { kind: Behavior["kind"]; title: string; art: string; items: Behavior[]; disabled: boolean; cost?: string | undefined; onTap: OnTap }

/** Grosses tuiles illustrées : règles (corail) ou bonnes actions (menthe), avec d'autres montants sous chaque bonne action. */
function TapSection(p: TapSectionProps) {
  const list = p.items.filter((b) => b.kind === p.kind);
  return (
    <>
      <h2 className="p-section-title"><Art value={artValue(p.art)} size={36} />{p.title}</h2>
      {list.length === 0 && <p className="muted small">Rien à afficher : ajoute-en dans l'onglet Règles.</p>}
      {p.kind === "bonus" && list.length > 0 && <p className="muted small">Un appui sur l'image donne les points habituels. Pour en donner plus ou moins, touche un montant dessous.</p>}
      <div className="p-tiles">
        {list.map((b) => p.kind === "bonus"
          ? (
            <div key={b.id} className="p-bonus-tile">
              <Tile behavior={b} cost={`+${b.points}`} disabled={p.disabled} onTap={p.onTap} />
              <BonusPoints label={b.title || artLabel(b.emoji)} except={b.points} disabled={p.disabled} onPick={(n) => void p.onTap(b, n)} />
            </div>
          )
          : <Tile key={b.id} behavior={b} cost={p.cost ?? `−${b.points}`} disabled={p.disabled} onTap={p.onTap} />)}
      </div>
    </>
  );
}

function Tile({ behavior: b, cost, disabled, onTap }: { behavior: Behavior; cost: string; disabled: boolean; onTap: OnTap }) {
  return (
    <button className={`tap ${b.kind}`} disabled={disabled} onClick={() => void onTap(b)}>
      <span className="emoji"><Art value={b.emoji} size={56} /></span>
      <span>{b.title}</span>
      <span className="pts">{cost}</span>
    </button>
  );
}

const TOOLS: ReadonlyArray<[Tool, string, string]> = [
  ["custom", "bh-thumb", "Autre chose…"],
  ["code", "rw-tablet", "Connecter sa tablette"],
  ["wallet", "coin", "Corriger la cagnotte"],
  ["history", "bh-broom", "Nettoyer l'historique"],
  ["edit", "av-fox", "Modifier"],
];

function PanelTools({ onOpen }: { onOpen: (t: Tool) => void }) {
  return (
    <div className="p-tools">
      {TOOLS.map(([id, art, label]) => (
        <button key={id} className="btn ghost small" onClick={() => onOpen(id)}><Art value={artValue(art)} size={24} />{label}</button>
      ))}
    </div>
  );
}

function PairingModal({ ctx, child, onClose }: { ctx: ParentCtx; child: Child; onClose: () => void }) {
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const fail = ctx.fail;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { api.pairingCode(child.id).then(setCode).catch(fail); }, [child.id]);
  return (
    <Modal title={`Tablette de ${child.name}`} onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>Sur la tablette, ouvre Objectif Enfant, choisis « Je suis un enfant » et tape ce code :</p>
      <div className="big-number" style={{ textAlign: "center", letterSpacing: 8 }}>{code?.code ?? "……"}</div>
      {code && <p className="muted small" style={{ textAlign: "center", margin: 0 }}>Valable jusqu'à {new Date(code.expiresAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</p>}
    </Modal>
  );
}

function CustomModal({ ctx, child, onClose, onDone }: { ctx: ParentCtx; child: Child; onClose: () => void; onDone: () => Promise<void> }) {
  const [kind, setKind] = useState<"penalty" | "bonus">("penalty");
  const [label, setLabel] = useState("");
  const [points, setPoints] = useState(1);
  // méthode positive : une règle oubliée coûte un joker, il n'y a pas de points à retirer
  const jokers = child.week?.jokers;
  const noPoints = Boolean(jokers) && kind === "penalty";
  const save = async () => {
    try {
      await api.tap(child.id, { kind, points: noPoints ? 1 : points, label, emoji: kind === "penalty" ? "😬" : "🌟" });
      await Promise.all([ctx.reload(), onDone()]);
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title="Autre chose" onClose={onClose}>
      <div className="row">
        <button className={`btn small ${kind === "penalty" ? "tomato" : "ghost"}`} onClick={() => setKind("penalty")}>{jokers ? "Règle oubliée" : "Retirer"}</button>
        <button className={`btn small ${kind === "bonus" ? "mint" : "ghost"}`} onClick={() => setKind("bonus")}>Ajouter</button>
      </div>
      <label className="field">Pourquoi ?<input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. a menti sur ses devoirs" autoFocus /></label>
      {noPoints && jokers
        ? <p className="muted small" role="note">{jokers.total > 0 ? "Coûte un joker, aucun point n'est retiré." : "Seulement noté dans le journal, aucun point n'est retiré."}</p>
        : <label className="field">Points<input className="input" type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Math.max(1, Number(e.target.value)))} /></label>}
      <button className="btn" disabled={!label.trim()} onClick={save}>Valider</button>
    </Modal>
  );
}

/** Garde seulement les chiffres d'une saisie (pas de signe : le sens est choisi avec Retirer / Ajouter). */
export const digitsOnly = (text: string): string => text.replace(/\D/g, "").slice(0, 6);

function WalletModal({ ctx, child, onClose }: { ctx: ParentCtx; child: Child; onClose: () => void }) {
  const [mode, setMode] = useState<"remove" | "add">("add");
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const delta = mode === "add" ? Number(amount) : -Number(amount);
  const balance = child.wallet + delta;
  const save = async () => {
    try {
      await api.adjust(child.id, delta, label || undefined);
      await ctx.reload();
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title="Corriger la cagnotte" onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>Actuellement {child.wallet} points. Utile pour reprendre un ancien solde, offrir un cadeau ou retirer des points versés par erreur.</p>
      <div className="row">
        <button className={`btn small ${mode === "remove" ? "tomato" : "ghost"}`} aria-pressed={mode === "remove"} onClick={() => setMode("remove")}>Retirer</button>
        <button className={`btn small ${mode === "add" ? "mint" : "ghost"}`} aria-pressed={mode === "add"} onClick={() => setMode("add")}>Ajouter</button>
      </div>
      <label className="field">Nombre de points
        <input className="input" type="text" inputMode="numeric" placeholder="0" value={amount} onChange={(e) => setAmount(digitsOnly(e.target.value))} autoFocus />
      </label>
      {mode === "remove" && child.wallet > 0 && (
        <button className="btn ghost small" onClick={() => setAmount(String(child.wallet))}>Tout retirer ({child.wallet} pts)</button>
      )}
      <label className="field">Motif<input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={mode === "add" ? "Cadeau d'anniversaire" : "Points versés par erreur"} /></label>
      {balance < 0 && <div className="pill red" role="alert">La cagnotte ne contient que {child.wallet} points</div>}
      <button className="btn" disabled={delta === 0 || balance < 0} onClick={save}>Nouveau solde : {balance} pts</button>
    </Modal>
  );
}

interface HistoryModalProps { ctx: ParentCtx; child: Child; onClose: () => void; onDone: () => Promise<void> }

/** Efface l'historique d'un enfant (les points de la période en cours restent), et sa cagnotte si le parent le demande. */
function HistoryModal({ ctx, child, onClose, onDone }: HistoryModalProps) {
  const [emptyWallet, setEmptyWallet] = useState(false);
  const period = rhythmWords(ctx.data.family).now;
  const clear = async () => {
    try {
      const res = await api.clearHistory(child.id, emptyWallet);
      await Promise.all([ctx.reload(), onDone()]);
      ctx.toast(clearedText(res.removed, emptyWallet));
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title={`Nettoyer l'historique de ${child.name}`} onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>
        Les bilans passés, les corrections de cagnotte et les achats disparaissent de l'historique, pour toi comme sur sa tablette.
        Les points gagnés ou perdus {period} ne bougent pas.
      </p>
      <label className="row p-check">
        <input type="checkbox" checked={emptyWallet} onChange={(e) => setEmptyWallet(e.target.checked)} />
        <span>Remettre aussi la cagnotte à zéro (elle contient {child.wallet} pts)</span>
      </label>
      <p className="muted small" style={{ margin: 0 }}>Cette action ne s'annule pas.</p>
      <button className="btn tomato" onClick={() => void clear()}>{emptyWallet ? "Effacer l'historique et vider la cagnotte" : "Effacer l'historique"}</button>
    </Modal>
  );
}

/** Message de confirmation après un nettoyage. */
export function clearedText(removed: number, emptyWallet: boolean): string {
  const lines = removed === 0 ? "Historique déjà propre" : `Historique nettoyé (${removed} ligne${removed > 1 ? "s" : ""})`;
  return emptyWallet ? `${lines}, cagnotte remise à zéro` : lines;
}

function EditModal({ ctx, child, onClose, onRemoved }: { ctx: ParentCtx; child: Child; onClose: () => void; onRemoved: () => void }) {
  const [name, setName] = useState(child.name);
  const [emoji, setEmoji] = useState(child.emoji);
  const [color, setColor] = useState(child.color);
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(child.avatarUrl);
  const [onDemand, setOnDemand] = useState(child.onDemand);
  const { period } = rhythmWords(ctx.data.family);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await api.upload(file);
      setAvatarKey(res.key);
      setPreview(res.url);
    } catch (e) {
      ctx.fail(e);
    }
  };
  const save = async () => {
    try {
      await api.updateChild(child.id, { name, emoji, color, onDemand, ...(avatarKey ? { avatarKey } : {}) });
      await ctx.reload();
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Retirer ${child.name} ? Son historique sera conservé mais caché.`)) return;
    await api.removeChild(child.id).catch(ctx.fail);
    await ctx.reload();
    onRemoved();
  };
  return (
    <Modal title={`Modifier ${child.name}`} onClose={onClose}>
      <div className="row" style={{ justifyContent: "center" }}><Avatar child={{ name, emoji, color, avatarUrl: preview }} size={90} /></div>
      <label className="field">Photo <span className="hint">facultatif, 2 Mo max</span>
        <input className="input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void upload(e.target.files?.[0])} />
      </label>
      <label className="field">Prénom<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div className="field">Animal<EmojiPicker value={emoji} onChange={setEmoji} kind="avatar" /></div>
      <div className="field">Couleur<ColorPicker value={color} onChange={setColor} /></div>
      <label className="row p-check">
        <input type="checkbox" checked={onDemand} onChange={(e) => setOnDemand(e.target.checked)} />
        <span>N'est pas là tous les jours
          <span className="hint">garde alternée : sa {period} reste en pause, sans point à gagner, tant que tu ne la débloques pas depuis sa carte</span>
        </span>
      </label>
      <button className="btn" onClick={save}>Enregistrer</button>
      <button className="btn tomato small" onClick={() => void remove()}>Retirer cet enfant</button>
    </Modal>
  );
}
