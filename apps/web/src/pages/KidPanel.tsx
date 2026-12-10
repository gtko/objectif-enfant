import { useCallback, useEffect, useState } from "react";
import { api } from "../data/api";
import type { Behavior, Child, PointEvent } from "../data/types";
import { Avatar, buzz, ColorPicker, EmojiPicker, Modal, Ring } from "../ui/components";
import { countdown, pointsValue } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import { Timeline } from "./Timeline";

export function KidPanel({ ctx, child, onBack }: { ctx: ParentCtx; child: Child; onBack: () => void }) {
  const [events, setEvents] = useState<PointEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"code" | "custom" | "edit" | "wallet" | null>(null);
  const loadEvents = useCallback(async () => setEvents((await api.child(child.id)).events), [child.id]);
  useEffect(() => { void loadEvents(); }, [loadEvents, child.wallet, child.week?.score]);

  const active = ctx.data.behaviors.filter((b) => b.active);
  const rules = active.filter((b) => b.kind === "rule");
  const bonuses = active.filter((b) => b.kind === "bonus");
  const week = child.week;

  async function tap(b: Behavior) {
    setBusy(true);
    buzz(b.kind === "rule" ? 60 : 25);
    try {
      const res = await api.tap(child.id, { behaviorId: b.id });
      await Promise.all([ctx.reload(), loadEvents()]);
      ctx.toast(`${b.emoji} ${res.event.delta > 0 ? "+" : ""}${res.event.delta} pour ${child.name}`, {
        label: "Annuler",
        run: () => void api.undo(res.event.id).then(() => Promise.all([ctx.reload(), loadEvents()])).catch(ctx.fail),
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
      await Promise.all([ctx.reload(), loadEvents()]);
      ctx.toast("Annulé ↩️");
    } catch (e) {
      ctx.fail(e);
    }
  }

  return (
    <div className="stack">
      <button className="btn ghost small" style={{ alignSelf: "flex-start" }} onClick={onBack}>← Tous les enfants</button>
      <div className="card row wrap" style={{ gap: 18 }}>
        <Avatar child={child} size={84} />
        <div className="stack" style={{ flex: 1, gap: 6, minWidth: 180 }}>
          <h1>{child.name}</h1>
          <span className="coin" style={{ alignSelf: "flex-start" }}>Cagnotte : {child.wallet} pts ≈ {pointsValue(child.wallet, ctx.data.family)}</span>
          {week && <span className="muted small">Bilan de la semaine dans {countdown(week.endAt)}</span>}
        </div>
        {week && <Ring value={week.score} max={week.max} size={120} color={child.color} label="cette semaine" />}
      </div>

      <div className="split">
        <div className="stack">
          <h2>Règle pas respectée 😬</h2>
          <div className="grid tight">
            {rules.map((b) => (
              <button key={b.id} className="tap rule" disabled={busy || week?.score === 0} onClick={() => void tap(b)}>
                <span className="emoji">{b.emoji}</span>
                <span>{b.title}</span>
                <span className="pts">−{b.points}</span>
              </button>
            ))}
          </div>
          <h2>Bonne action 🌟</h2>
          <div className="grid tight">
            {bonuses.map((b) => (
              <button key={b.id} className="tap bonus" disabled={busy || (week ? week.score >= week.max : false)} onClick={() => void tap(b)}>
                <span className="emoji">{b.emoji}</span>
                <span>{b.title}</span>
                <span className="pts">+{b.points}</span>
              </button>
            ))}
          </div>
          {week && week.score >= week.max && <div className="pill gold">Plafond de {week.max} points atteint cette semaine 🏅</div>}
          <div className="row wrap">
            <button className="btn ghost small" onClick={() => setModal("custom")}>✏️ Autre chose…</button>
            <button className="btn ghost small" onClick={() => setModal("code")}>📲 Connecter sa tablette</button>
            <button className="btn ghost small" onClick={() => setModal("wallet")}>🪙 Corriger la cagnotte</button>
            <button className="btn ghost small" onClick={() => setModal("edit")}>🎨 Modifier</button>
          </div>
        </div>
        <div className="card stack">
          <h2>Historique</h2>
          <Timeline events={events} onUndo={(ev) => void undo(ev)} openWeekId={week?.id ?? null} />
        </div>
      </div>

      {modal === "code" && <PairingModal ctx={ctx} child={child} onClose={() => setModal(null)} />}
      {modal === "custom" && <CustomModal ctx={ctx} child={child} onClose={() => setModal(null)} onDone={loadEvents} />}
      {modal === "wallet" && <WalletModal ctx={ctx} child={child} onClose={() => setModal(null)} />}
      {modal === "edit" && <EditModal ctx={ctx} child={child} onClose={() => setModal(null)} onRemoved={onBack} />}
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
  const save = async () => {
    try {
      await api.tap(child.id, { kind, points, label, emoji: kind === "penalty" ? "😬" : "🌟" });
      await Promise.all([ctx.reload(), onDone()]);
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title="Autre chose" onClose={onClose}>
      <div className="row">
        <button className={`btn small ${kind === "penalty" ? "tomato" : "ghost"}`} onClick={() => setKind("penalty")}>Retirer</button>
        <button className={`btn small ${kind === "bonus" ? "mint" : "ghost"}`} onClick={() => setKind("bonus")}>Ajouter</button>
      </div>
      <label className="field">Pourquoi ?<input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. a menti sur ses devoirs" autoFocus /></label>
      <label className="field">Points<input className="input" type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Math.max(1, Number(e.target.value)))} /></label>
      <button className="btn" disabled={!label.trim()} onClick={save}>Valider</button>
    </Modal>
  );
}

function WalletModal({ ctx, child, onClose }: { ctx: ParentCtx; child: Child; onClose: () => void }) {
  const [delta, setDelta] = useState(0);
  const [label, setLabel] = useState("");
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
      <p className="muted" style={{ margin: 0 }}>Actuellement {child.wallet} points. Utile pour reprendre un ancien solde ou offrir un cadeau d'anniversaire.</p>
      <label className="field">Ajouter (ou retirer avec un nombre négatif)<input className="input" type="number" value={delta} onChange={(e) => setDelta(Math.trunc(Number(e.target.value)))} /></label>
      <label className="field">Motif<input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Cadeau d'anniversaire" /></label>
      <button className="btn" disabled={delta === 0} onClick={save}>Nouveau solde : {child.wallet + delta} pts</button>
    </Modal>
  );
}

function EditModal({ ctx, child, onClose, onRemoved }: { ctx: ParentCtx; child: Child; onClose: () => void; onRemoved: () => void }) {
  const [name, setName] = useState(child.name);
  const [emoji, setEmoji] = useState(child.emoji);
  const [color, setColor] = useState(child.color);
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(child.avatarUrl);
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
      await api.updateChild(child.id, { name, emoji, color, ...(avatarKey ? { avatarKey } : {}) });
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
      <div className="field">Animal<EmojiPicker value={emoji} onChange={setEmoji} /></div>
      <div className="field">Couleur<ColorPicker value={color} onChange={setColor} /></div>
      <button className="btn" onClick={save}>Enregistrer</button>
      <button className="btn tomato small" onClick={() => void remove()}>Retirer cet enfant</button>
    </Modal>
  );
}
