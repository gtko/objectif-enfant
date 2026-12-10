import { useCallback, useEffect, useState, type ReactNode } from "react";
import confetti from "canvas-confetti";
import { assetUrl } from "../data/api";
import type { Child } from "../data/types";

export function Avatar({ child, size = 64 }: { child: Pick<Child, "emoji" | "color" | "avatarUrl" | "name">; size?: number }) {
  const url = assetUrl(child.avatarUrl);
  return (
    <div className="avatar" style={{ width: size, height: size, background: child.color, fontSize: size * 0.55 }} aria-label={child.name}>
      {url ? <img src={url} alt="" /> : child.emoji}
    </div>
  );
}

export function Ring({ value, max, size = 120, color = "#7c5cff", label }: { value: number; max: number; size?: number; color?: string; label?: string }) {
  const stroke = size * 0.11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#efe9ff" strokeWidth={stroke} fill="none" />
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
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">✖️</button>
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

export function EmojiPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <div className="emoji-grid">
      {EMOJIS.map((e) => <button type="button" key={e} className={e === value ? "on" : ""} onClick={() => onChange(e)}>{e}</button>)}
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="colors">
      {COLORS.map((c) => <button type="button" key={c} aria-label={c} className={c === value ? "on" : ""} style={{ background: c }} onClick={() => onChange(c)} />)}
    </div>
  );
}

export function celebrate(): void {
  void confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 }, colors: ["#7c5cff", "#ff7ab6", "#ffd84a", "#2ed3a0", "#4cc3ff"] });
}

/** Petite vibration sur mobile (Android/Tauri), silencieuse ailleurs. */
export function buzz(ms = 30): void {
  if ("vibrate" in navigator) navigator.vibrate(ms);
}
