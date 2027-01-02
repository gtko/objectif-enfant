import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type ParentAccount } from "../data/api";
import type { Behavior, Child, Claim, Family, Me, Pot, Redemption, Reward } from "../data/types";
import { artValue } from "../ui/art";
import { Art, EmptyState, Toast, useToast } from "../ui/components";
import { usePlace } from "../ui/scene/store";
import { KidsTab } from "./KidsTab";
import { RulesTab } from "./RulesTab";
import { RewardsTab } from "./RewardsTab";
import { PurchasesTab } from "./PurchasesTab";
import { SettingsTab } from "./SettingsTab";
import "./parent.css";

export interface ParentData {
  family: Family;
  parents: ParentAccount[];
  children: Child[];
  behaviors: Behavior[];
  rewards: Reward[];
  pending: Redemption[];
  /** Missions cochées par les enfants, en attente de validation. */
  claims: Claim[];
  /** Projet de famille en cours (cagnotte commune), s'il y en a un. */
  pot: Pot | null;
}

export interface ParentCtx {
  data: ParentData;
  reload: () => Promise<void>;
  toast: (text: string, action?: { label: string; run: () => void }) => void;
  fail: (err: unknown) => void;
}

type Tab = "kids" | "rules" | "rewards" | "purchases" | "settings";
/** Onglet, clé d'illustration, libellé (toujours visible). */
const TABS: ReadonlyArray<[Tab, string, string]> = [
  ["kids", "nav-kids", "Enfants"],
  ["rules", "nav-rules", "Règles"],
  ["rewards", "nav-shop", "Boutique"],
  ["purchases", "nav-purchases", "Achats"],
  ["settings", "nav-settings", "Réglages"],
];

export function ParentApp({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("kids");
  const [data, setData] = useState<ParentData | null>(null);
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  usePlace("parent");

  const reload = useCallback(async () => {
    const [f, c, b, r, p, m, pot] = await Promise.all([api.family(), api.children(), api.behaviors(), api.rewards(), api.redemptions("pending"), api.claims(), api.pot()]);
    setData({ family: f.family, parents: f.parents, children: c.children, behaviors: b.behaviors, rewards: r.rewards, pending: p.redemptions, claims: m.claims, pot: pot.pot });
    setFailed(false);
  }, []);

  const firstLoad = useCallback(() => { reload().catch(() => setFailed(true)); }, [reload]);

  useEffect(() => {
    firstLoad();
    const t = setInterval(() => void reload().catch(() => undefined), 30_000);
    return () => clearInterval(t);
  }, [firstLoad, reload]);

  if (!data) return <LoadingState failed={failed} onRetry={firstLoad} />;

  const ctx: ParentCtx = {
    data,
    reload,
    toast: toast.show,
    fail: (err) => toast.show(err instanceof ApiError ? err.message : "Oups, une erreur est survenue"),
  };

  return (
    <>
      <div className="page p-page stack">
        <BrandHeader family={data.family.name} />
        {tab === "kids" && <KidsTab ctx={ctx} parentName={me.parent?.name ?? ""} onShop={() => setTab("rewards")} />}
        {tab === "rules" && <RulesTab ctx={ctx} />}
        {tab === "rewards" && <RewardsTab ctx={ctx} />}
        {tab === "purchases" && <PurchasesTab ctx={ctx} />}
        {tab === "settings" && <SettingsTab ctx={ctx} meId={me.parent?.id ?? null} onLogout={onLogout} />}
      </div>
      <TabBar tab={tab} pending={data.pending.length} onTab={setTab} />
      <Toast msg={toast.msg} onDone={toast.clear} />
    </>
  );
}

function LoadingState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (failed) {
    return (
      <div className="page p-state">
        <EmptyState pose="sad" title="Impossible de charger l'espace famille"
          text="Vérifie ta connexion, puis réessaie." action={{ label: "Réessayer", onClick: onRetry }} />
      </div>
    );
  }
  return (
    <div className="page p-state" aria-busy="true">
      <Art value={artValue("mascot-sleep")} size={132} label="Chargement" className="mascot-img" />
    </div>
  );
}

function BrandHeader({ family }: { family: string }) {
  return (
    <header className="p-header">
      <div className="p-brand">
        <Art value={artValue("mascot-wave")} size={48} />
        <div className="p-brand-text">
          <span className="brand">Objectif<span> Enfant</span></span>
          <span className="p-family">{family}</span>
        </div>
      </div>
    </header>
  );
}

function TabBar({ tab, pending, onTab }: { tab: Tab; pending: number; onTab: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {TABS.map(([id, art, label]) => (
        <button key={id} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => onTab(id)}>
          <span className="i"><Art value={artValue(art)} size={34} /></span>
          {label}
          {id === "purchases" && pending > 0 && <span className="badge">{pending}</span>}
        </button>
      ))}
    </nav>
  );
}
