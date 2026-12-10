import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../data/api";
import type { Behavior, Child, Family, Me, Redemption, Reward } from "../data/types";
import { Toast, useToast } from "../ui/components";
import { KidsTab } from "./KidsTab";
import { RulesTab } from "./RulesTab";
import { RewardsTab } from "./RewardsTab";
import { PurchasesTab } from "./PurchasesTab";
import { SettingsTab } from "./SettingsTab";

export interface ParentData {
  family: Family;
  children: Child[];
  behaviors: Behavior[];
  rewards: Reward[];
  pending: Redemption[];
}

export interface ParentCtx {
  data: ParentData;
  reload: () => Promise<void>;
  toast: (text: string, action?: { label: string; run: () => void }) => void;
  fail: (err: unknown) => void;
}

type Tab = "kids" | "rules" | "rewards" | "purchases" | "settings";
const TABS: ReadonlyArray<[Tab, string, string]> = [
  ["kids", "👧", "Enfants"],
  ["rules", "📜", "Règles"],
  ["rewards", "🎁", "Boutique"],
  ["purchases", "🛍️", "Achats"],
  ["settings", "⚙️", "Réglages"],
];

export function ParentApp({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("kids");
  const [data, setData] = useState<ParentData | null>(null);
  const toast = useToast();

  const reload = useCallback(async () => {
    const [f, c, b, r, p] = await Promise.all([api.family(), api.children(), api.behaviors(), api.rewards(), api.redemptions("pending")]);
    setData({ family: f.family, children: c.children, behaviors: b.behaviors, rewards: r.rewards, pending: p.redemptions });
  }, []);

  useEffect(() => {
    void reload();
    const t = setInterval(() => void reload().catch(() => undefined), 30_000);
    return () => clearInterval(t);
  }, [reload]);

  if (!data) return <div className="page hero"><img className="logo" src="/icon.svg" alt="Chargement" /></div>;

  const ctx: ParentCtx = {
    data,
    reload,
    toast: toast.show,
    fail: (err) => toast.show(err instanceof ApiError ? err.message : "Oups, une erreur est survenue"),
  };

  return (
    <>
      <div className="page stack">
        <div className="row spread">
          <div>
            <div className="muted small">Bonjour {me.parent?.name ?? ""} 👋</div>
            <h1>{data.family.name}</h1>
          </div>
          <img src="/icon.svg" alt="" width={48} height={48} />
        </div>
        {tab === "kids" && <KidsTab ctx={ctx} />}
        {tab === "rules" && <RulesTab ctx={ctx} />}
        {tab === "rewards" && <RewardsTab ctx={ctx} />}
        {tab === "purchases" && <PurchasesTab ctx={ctx} />}
        {tab === "settings" && <SettingsTab ctx={ctx} onLogout={onLogout} />}
      </div>
      <nav className="tabbar">
        {TABS.map(([id, icon, label]) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            <span className="i">{icon}</span>
            {label}
            {id === "purchases" && data.pending.length > 0 && <span className="badge">{data.pending.length}</span>}
          </button>
        ))}
      </nav>
      <Toast msg={toast.msg} onDone={toast.clear} />
    </>
  );
}
