import { useCallback, useEffect, useState } from "react";
import { canBuy, weeksToAfford } from "@objectif-enfant/core";
import { api, ApiError, assetUrl } from "../data/api";
import type { KidHome, Reward } from "../data/types";
import { Avatar, Bar, celebrate, Modal, Ring, Toast, useToast } from "../ui/components";
import { countdown, plural, pointsValue } from "../ui/format";
import { Timeline } from "./Timeline";

const SEEN_KEY = "oe.kid.seenWallet";

export function KidApp({ onLogout }: { onLogout: () => void }) {
  const [home, setHome] = useState<KidHome | null>(null);
  const [buying, setBuying] = useState<Reward | null>(null);
  const [tab, setTab] = useState<"home" | "shop" | "history">("home");
  const toast = useToast();

  const load = useCallback(async () => {
    const data = await api.kid();
    setHome(data);
    const seen = Number(localStorage.getItem(SEEN_KEY) ?? data.child.wallet);
    if (data.child.wallet > seen) {
      celebrate();
      toast.show(`🏆 +${data.child.wallet - seen} points dans ta cagnotte !`);
    }
    localStorage.setItem(SEEN_KEY, String(data.child.wallet));
  }, [toast.show]);

  useEffect(() => {
    void load().catch(() => undefined);
    const t = setInterval(() => void load().catch(() => undefined), 20_000);
    return () => clearInterval(t);
  }, [load]);

  if (!home) return <div className="page hero"><img className="logo" src="/icon.svg" alt="Chargement" /></div>;
  const { child, family, rewards, events } = home;
  const week = child.week;
  const target = rewards.find((r) => r.id === child.targetRewardId) ?? null;

  const buy = async (r: Reward) => {
    try {
      await api.buy(r.id);
      localStorage.setItem(SEEN_KEY, String(child.wallet - r.costPoints));
      celebrate();
      toast.show(`${r.emoji} Acheté ! Papa ou maman va te le donner.`);
      setBuying(null);
      await load();
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Oups");
    }
  };
  const aim = async (r: Reward) => {
    await api.setTarget(child.targetRewardId === r.id ? null : r.id).catch(() => undefined);
    setBuying(null);
    await load();
  };

  return (
    <>
      <div className="page stack">
        <div className="kid-hero stack" style={{ background: `linear-gradient(135deg, ${child.color}, #7c5cff)` }}>
          <div className="row">
            <Avatar child={child} size={72} />
            <div>
              <div style={{ opacity: 0.85 }}>Salut</div>
              <h1>{child.name} !</h1>
            </div>
          </div>
          <div className="row wrap" style={{ gap: 18, zIndex: 1 }}>
            {week && (
              <div className="card" style={{ padding: 14 }}>
                <Ring value={week.score} max={week.max} size={130} color={child.color} label="cette semaine" />
              </div>
            )}
            <div className="stack" style={{ gap: 6, flex: 1, minWidth: 200 }}>
              <div style={{ opacity: 0.9 }}>Ma cagnotte</div>
              <div className="big-number">🪙 {child.wallet}</div>
              <div style={{ opacity: 0.9 }}>≈ {pointsValue(child.wallet, family)} en vrai</div>
              {week && <div className="pill" style={{ alignSelf: "flex-start" }}>🏆 Bilan dans {countdown(week.endAt)}</div>}
            </div>
          </div>
          {week && <Stars score={week.score} max={week.max} />}
        </div>

        {tab === "home" && (
          <>
            {target ? (
              <div className="card stack">
                <div className="row spread"><h2>Mon objectif {target.emoji}</h2><span className="coin">{target.costPoints} pts</span></div>
                <div>{target.title}</div>
                <Bar value={child.wallet} max={target.costPoints} />
                <div className="muted">
                  {canBuy(child.wallet, target.costPoints)
                    ? "Tu peux l'acheter ! 🎉"
                    : `Encore ${target.costPoints - child.wallet} points, soit environ ${plural(weeksToAfford(target.costPoints, child.wallet, family.weeklyPoints), "semaine")} parfaite${weeksToAfford(target.costPoints, child.wallet, family.weeklyPoints) > 1 ? "s" : ""}.`}
                </div>
              </div>
            ) : (
              <div className="card clickable" onClick={() => setTab("shop")}>🎯 Choisis un objectif dans la boutique pour suivre ta progression !</div>
            )}
            <div className="card stack">
              <h2>Ma semaine</h2>
              <Timeline events={events.filter((e) => e.weekId === week?.id && !e.undone)} openWeekId={null} />
            </div>
            {child.lastWeek && <div className="card">La semaine dernière, tu as gagné <b>{child.lastWeek.points}</b> points sur {child.lastWeek.max} 👏</div>}
          </>
        )}

        {tab === "shop" && (
          <div className="grid tight">
            {rewards.map((r) => {
              const ok = canBuy(child.wallet, r.costPoints);
              return (
                <div key={r.id} className={`card clickable shop-item ${ok ? "" : "locked"}`} onClick={() => setBuying(r)}>
                  {child.targetRewardId === r.id && <span className="target-flag">🎯</span>}
                  {r.imageUrl ? <img src={assetUrl(r.imageUrl) ?? ""} alt="" /> : <span className="emoji">{r.emoji}</span>}
                  <h3>{r.title}</h3>
                  <span className="coin">{r.costPoints}</span>
                  <Bar value={child.wallet} max={r.costPoints} />
                  {r.realCents !== null && <span className="muted small">vaut {pointsValue(r.costPoints, family)}</span>}
                </div>
              );
            })}
          </div>
        )}

        {tab === "history" && (
          <div className="card stack">
            <h2>Mon histoire</h2>
            <Timeline events={events} openWeekId={null} />
            <button className="btn ghost small" onClick={onLogout}>Déconnecter cette tablette</button>
          </div>
        )}
      </div>

      <nav className="tabbar">
        {([["home", "🏠", "Moi"], ["shop", "🎁", "Boutique"], ["history", "📖", "Histoire"]] as const).map(([id, i, l]) => (
          <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}><span className="i">{i}</span>{l}</button>
        ))}
      </nav>

      {buying && (
        <Modal title={buying.title} onClose={() => setBuying(null)}>
          <div style={{ textAlign: "center", fontSize: 72 }}>{buying.imageUrl ? <img src={assetUrl(buying.imageUrl) ?? ""} alt="" style={{ width: 120, borderRadius: 20 }} /> : buying.emoji}</div>
          {buying.description && <p className="muted" style={{ margin: 0 }}>{buying.description}</p>}
          <div className="row spread"><span>Prix</span><span className="coin">{buying.costPoints} pts</span></div>
          <div className="row spread"><span>Ta cagnotte</span><span className="coin">{child.wallet} pts</span></div>
          {canBuy(child.wallet, buying.costPoints) ? (
            <button className="btn mint block" onClick={() => void buy(buying)}>Je l'achète ! 🎉</button>
          ) : (
            <div className="pill" style={{ padding: 10 }}>
              Il te manque {buying.costPoints - child.wallet} points : environ {plural(weeksToAfford(buying.costPoints, child.wallet, family.weeklyPoints), "semaine")} sans bêtise 💪
            </div>
          )}
          <button className="btn ghost block" onClick={() => void aim(buying)}>{child.targetRewardId === buying.id ? "Ce n'est plus mon objectif" : "🎯 C'est mon objectif"}</button>
        </Modal>
      )}
      <Toast msg={toast.msg} onDone={toast.clear} />
    </>
  );
}

function Stars({ score, max }: { score: number; max: number }) {
  // 10 étoiles : chacune vaut un dixième de la semaine.
  const lit = max > 0 ? Math.round((score / max) * 10) : 0;
  return (
    <div className="stars" aria-label={`${score} sur ${max}`}>
      {Array.from({ length: 10 }, (_, i) => <span key={i} className={i < lit ? "" : "off"}>⭐</span>)}
    </div>
  );
}
