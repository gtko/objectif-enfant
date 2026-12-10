import { useState } from "react";
import { api } from "../data/api";
import type { Child } from "../data/types";
import { Avatar, ColorPicker, EmojiPicker, Modal, Ring } from "../ui/components";
import { countdown, pointsValue } from "../ui/format";
import type { ParentCtx } from "./ParentApp";
import { KidPanel } from "./KidPanel";

export function KidsTab({ ctx }: { ctx: ParentCtx }) {
  const { children, family } = ctx.data;
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const open = children.find((c) => c.id === openId);

  if (open) return <KidPanel ctx={ctx} child={open} onBack={() => setOpenId(null)} />;

  return (
    <div className="stack">
      {children.length === 0 && (
        <div className="card stack" style={{ textAlign: "center", alignItems: "center" }}>
          <div style={{ fontSize: 56 }}>👶</div>
          <h2>Ajoute ton premier enfant</h2>
          <p className="muted" style={{ margin: 0 }}>Chaque semaine il reçoit {family.weeklyPoints} points. Chaque règle oubliée lui en retire.</p>
        </div>
      )}
      <div className="grid">
        {children.map((c) => <KidCard key={c.id} child={c} ctx={ctx} onOpen={() => setOpenId(c.id)} />)}
      </div>
      <button className="btn ghost" onClick={() => setAdding(true)}>＋ Ajouter un enfant</button>
      {adding && <AddChild ctx={ctx} onClose={() => setAdding(false)} />}
    </div>
  );
}

function KidCard({ child, ctx, onOpen }: { child: Child; ctx: ParentCtx; onOpen: () => void }) {
  const week = child.week;
  return (
    <div className="card clickable stack" onClick={onOpen}>
      <div className="row">
        <Avatar child={child} size={58} />
        <div style={{ flex: 1 }}>
          <h2>{child.name}</h2>
          <span className="coin">{child.wallet} pts · {pointsValue(child.wallet, ctx.data.family)}</span>
        </div>
        {week && <Ring value={week.score} max={week.max} size={86} color={child.color} />}
      </div>
      {week && <div className="muted small">Bilan dans {countdown(week.endAt)}</div>}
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
      ctx.toast(`Bienvenue ${name} ! 🎉`);
      onClose();
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <Modal title="Nouvel enfant" onClose={onClose}>
      <div className="row" style={{ justifyContent: "center" }}><Avatar child={{ name, emoji, color, avatarUrl: null }} size={90} /></div>
      <label className="field">Prénom<input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
      <div className="field">Son animal<EmojiPicker value={emoji} onChange={setEmoji} /></div>
      <div className="field">Sa couleur<ColorPicker value={color} onChange={setColor} /></div>
      <button className="btn" disabled={!name.trim()} onClick={save}>Ajouter</button>
    </Modal>
  );
}
