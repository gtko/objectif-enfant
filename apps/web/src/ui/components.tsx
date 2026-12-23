import { useCallback, useEffect, useState, type ReactNode } from "react";
import confetti from "canvas-confetti";
import { assetUrl } from "../data/api";
import { cheer } from "./scene/store";
import { AVATAR_KEYS, BEHAVIOR_KEYS, LEGACY, REWARD_KEYS, artLabel, artValue, pastel, resolveArt } from "./art";
import type { Child } from "../data/types";

/** Avatar d'un enfant : photo si présente, sinon son illustration sur un fond pastel tiré de sa couleur. */
export function Avatar({ child, size = 64 }: { child: Pick<Child, "emoji" | "color" | "avatarUrl" | "name">; size?: number }) {
  const url = assetUrl(child.avatarUrl);
  return (
    <div className="avatar" role="img" aria-label={child.name}
      style={{ width: size, height: size, background: url ? child.color : pastel(child.color), fontSize: size * 0.55 }}>
      {url ? <img src={url} alt="" /> : <Art value={child.emoji} size={Math.round(size * 0.92)} />}
    </div>
  );
}

export function Ring({ value, max, size = 120, color = "#2F5D9B", label }: { value: number; max: number; size?: number; color?: string; label?: string }) {
  const stroke = size * 0.11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#CDB889" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: "stroke-dashoffset .6s cubic-bezier(.2,1.4,.4,1)" }} />
      </svg>
      <div className="center">
        <div className="big" style={{ fontSize: size * 0.28 }}>{value}</div>
        <div className="muted small">{label ?? `sur ${max}`}</div>
      </div>
    </div>
  );
}

export function Bar({ value, max }: { value: number; max: number }) {
  return <div className="bar"><span style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }} /></div>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="row spread">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface ToastMsg { text: string; action?: { label: string; run: () => void } }

export function Toast({ msg, onDone }: { msg: ToastMsg | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, msg.action ? 5000 : 2500);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <span>{msg.text}</span>
      {msg.action && <button onClick={() => { msg.action?.run(); onDone(); }}>{msg.action.label}</button>}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const show = useCallback((text: string, action?: ToastMsg["action"]) => setMsg(action ? { text, action } : { text }), []);
  const clear = useCallback(() => setMsg(null), []);
  return { msg, show, clear };
}

export const EMOJIS = ["🦊", "🐯", "🐼", "🦄", "🐸", "🐵", "🦁", "🐨", "🐰", "🐶", "🐱", "🐲", "🦖", "🐙", "🦋", "🐝",
  "⭐", "🌈", "🚀", "⚽", "🎮", "🎨", "🎸", "📚", "🍿", "🍕", "🎁", "🕹️", "🧹", "💛", "📱", "🙊", "🥊", "🙉", "🧦", "😴",
  "🦷", "🛁", "🥦", "🐕", "🍽️", "🏃", "🤝", "🧩", "🎬", "🏊", "🚲", "💎"];
export const COLORS = ["#ff8a3d", "#7c5cff", "#ff7ab6", "#2ed3a0", "#4cc3ff", "#ffb400", "#ff5d5d", "#8e6f4e"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="colors">
      {COLORS.map((c) => <button type="button" key={c} aria-label={c} className={c === value ? "on" : ""} style={{ background: c }} onClick={() => onChange(c)} />)}
    </div>
  );
}

/** Une pluie de pièces d'or devant l'écran, et un feu d'artifice au-dessus du château dans le décor. */
export function celebrate(): void {
  cheer();
  void confetti({ particleCount: 130, spread: 85, startVelocity: 48, origin: { y: 0.65 }, shapes: ["circle", "circle", "star"], scalar: 1.25, colors: ["#FFD36B", "#E5A92E", "#B8790F", "#FFF0B8", "#8FE6F7"] });
}

/** Tintement de pièces (deux notes aiguës) pour les validations ; silencieux si l'appareil n'a pas de son. */
export function chime(): void {
  const Audio = window.AudioContext;
  if (!Audio) return;
  try {
    const audio = new Audio();
    [988, 1319].forEach((freq, i) => {
      const start = audio.currentTime + i * 0.09;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
  } catch {
    /* le son est un plus : jamais une erreur */
  }
}

/** Petite vibration sur mobile (Android/Tauri), silencieuse ailleurs. */
export function buzz(ms = 30): void {
  if ("vibrate" in navigator) navigator.vibrate(ms);
}

/* ---------- Illustrations (mascotte Pépite, pièces, sélecteur d'icônes) ---------- */

/**
 * Illustration ou emoji de repli pour une valeur stockée (`i:<clé>` ou emoji).
 * Décorative (alt "") par défaut ; `label` = true pour le libellé de l'illustration, ou un texte précis.
 */
export function Art({ value, size = 40, label, className }: { value: string | null | undefined; size?: number; label?: boolean | string; className?: string }) {
  const art = resolveArt(value);
  const alt = typeof label === "string" ? label : label ? artLabel(value) : "";
  const cls = className ? `art ${className}` : "art";
  if ("src" in art) {
    return <img className={cls} src={art.src} alt={alt} width={size} height={size} loading="lazy" decoding="async" draggable={false} />;
  }
  return (
    <span className={`${cls} art-emoji`} style={{ width: size, height: size, fontSize: size * 0.8 }}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}>
      {art.emoji}
    </span>
  );
}

export type MascotPose = "wave" | "cheer" | "sad" | "sleep" | "think" | "gift" | "coins";

/** Pépite, l'étoile dorée. La bulle est un paragraphe, jamais un titre. */
export function Mascot({ pose = "wave", size = 120, bubble }: { pose?: MascotPose; size?: number; bubble?: ReactNode }) {
  return (
    <div className="mascot">
      <Art value={artValue(`mascot-${pose}`)} size={size} className="mascot-img" />
      {bubble !== undefined && <p className="bubble">{bubble}</p>}
    </div>
  );
}

/** Pièce dorée seule (`value` absent) ou pastille « pièce + montant ». */
export function Coin({ value, size = 22 }: { value?: ReactNode; size?: number }) {
  if (value === undefined) return <Art value={artValue("coin")} size={size} className="coin-icon" />;
  return <span className="coin">{value}</span>;
}

export function EmptyState({ pose = "think", title, text, action }: {
  pose?: MascotPose; title: string; text?: ReactNode; action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="empty-state">
      <Art value={artValue(`mascot-${pose}`)} size={132} className="mascot-img" />
      <h3>{title}</h3>
      {text !== undefined && <p className="muted">{text}</p>}
      {action && <button type="button" className="btn" onClick={action.onClick}>{action.label}</button>}
    </div>
  );
}

export type IconKind = "avatar" | "reward" | "behavior" | "all";
const KEYS_BY_KIND: Record<IconKind, readonly string[]> = {
  avatar: AVATAR_KEYS, reward: REWARD_KEYS, behavior: BEHAVIOR_KEYS, all: [...AVATAR_KEYS, ...REWARD_KEYS, ...BEHAVIOR_KEYS],
};
/** Emojis sans illustration proche, proposés en repli. */
export const FALLBACK_EMOJIS: readonly string[] = EMOJIS.filter((e) => !LEGACY[e]);

/** Sélecteur d'illustrations (valeur `i:<clé>`), puis quelques emojis en repli. */
export function IconPicker({ value, onChange, kind = "all" }: { value: string; onChange: (v: string) => void; kind?: IconKind }) {
  const current = resolveArt(value);
  const currentKey = "key" in current ? current.key : null;
  return (
    <div className="icon-picker">
      <div className="emoji-grid art-grid">
        {KEYS_BY_KIND[kind].map((k) => (
          <button type="button" key={k} className={k === currentKey ? "on" : ""} aria-pressed={k === currentKey}
            aria-label={artLabel(artValue(k))} onClick={() => onChange(artValue(k))}>
            <Art value={artValue(k)} size={44} />
          </button>
        ))}
      </div>
      <div className="emoji-grid">
        {FALLBACK_EMOJIS.map((e) => (
          <button type="button" key={e} className={e === value ? "on" : ""} aria-pressed={e === value} onClick={() => onChange(e)}>{e}</button>
        ))}
      </div>
    </div>
  );
}

/** Ancien nom, conservé pour les pages existantes. */
export const EmojiPicker = IconPicker;

/** En-tête de section illustré (cartes des onglets de configuration). */
export function SectionHead({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="c-head">
      <Art value={artValue(icon)} size={48} />
      <div className="c-head-text">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
