import { useCallback, useEffect, useRef, useState } from "react";
import { canBuy } from "@objectif-enfant/core";
import { api, ApiError, assetUrl } from "../data/api";
import type { Child, Family, Hero, KidHome, Mission, PointEvent, Pot, Redemption, Reward } from "../data/types";
import { artLabel, artValue, kidTint } from "../ui/art";
import { Art, Avatar, Bar, celebrate, chime, Coin, EmptyState, Mascot, Modal, Toast, useToast, type MascotPose } from "../ui/components";
import { afford, byTier, capitalize, comeBack, countdown, goalText, interestWhen, limitLabel, pointsValue, priceOf, relativeTime, rewardLock, rhythmWords, savingsTip, streakText, TIER_WORDS, waitCount } from "../ui/format";
import { tickedText } from "../ui/auto";
import { deltaLabel, deltaTone, methodWords, positiveMood } from "../ui/positive";
import { kidNews, seenNow, type Seen } from "../ui/progress";
import { pathShare, Pips, Trail } from "../ui/Trail";
import { usePlace, type Place } from "../ui/scene/store";
import { JokerCard } from "./KidJokers";
import { KidHero } from "./KidHero";
import { approvedNews, freshlyApproved, Missions } from "./KidMissions";
import { givenText, KidPot, potNews } from "./KidPot";
import { LevelChip, ProgressModal } from "./KidProgress";
import { KidWorld } from "./KidWorld";
import "./kid.css";

const SEEN_KEY = "oe.kid.seenWallet";
const SEEN_LEVEL_KEY = "oe.kid.seenLevel";
const SEEN_BADGES_KEY = "oe.kid.seenBadges";
type KidTab = "world" | "home" | "hero" | "shop" | "history";
const TABS: ReadonlyArray<readonly [KidTab, string, string]> = [
  ["world", "nav-world", "Aventure"],
  ["home", "nav-home", "Moi"],
  ["hero", "nav-hero", "Héros"],
  ["shop", "nav-shop", "Boutique"],
  ["history", "nav-history", "Histoire"],
];
/** Lieu du décor 3D montré derrière chaque onglet. */
const PLACES: Readonly<Record<KidTab, Place>> = { world: "world", home: "kid", hero: "hero", shop: "shop", history: "history" };
/** Nombre d'envies montrées sur l'écran « Moi » (la boutique les montre toutes). */
const HOME_WISHES = 4;

/** Message de Pépite selon la part de la période (« semaine » ou « journée ») encore en poche. */
export function weekMood(score: number, max: number, period = "semaine"): { pose: MascotPose; text: string } {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.8) return { pose: "cheer", text: `Super ${period}, continue !` };
  if (ratio >= 0.5) return { pose: "wave", text: `Pas mal ! Encore un effort et ce sera une belle ${period}.` };
  return { pose: "sad", text: `${capitalize(period)} difficile… Tu peux encore te rattraper !` };
}

/** Force du phare du château : la part des points de la période déjà en poche. */
export function beaconPower(week: Child["week"]): number {
  return week && week.max > 0 ? week.score / week.max : 0;
}

/** Envies dans l'ordre : l'objectif d'abord, puis les autres. */
export function sortWishes(rewards: Reward[], targetId: string | null): Reward[] {
  return [...rewards].sort((a, b) => Number(b.id === targetId) - Number(a.id === targetId));
}

/** Ce que la tablette a déjà fêté, gardé sur l'appareil ; au premier passage, tout est considéré comme déjà vu. */
function readSeen(current: Seen): Seen {
  const wallet = localStorage.getItem(SEEN_KEY);
  const level = localStorage.getItem(SEEN_LEVEL_KEY);
  const badges = localStorage.getItem(SEEN_BADGES_KEY);
  return {
    wallet: wallet === null ? current.wallet : Number(wallet),
    level: level === null ? current.level : Number(level),
    badges: badges === null ? current.badges : badges.split(",").filter(Boolean),
  };
}

function writeSeen(seen: Seen): void {
  localStorage.setItem(SEEN_KEY, String(seen.wallet));
  localStorage.setItem(SEEN_LEVEL_KEY, String(seen.level));
  localStorage.setItem(SEEN_BADGES_KEY, seen.badges.join(","));
}

function useKidHome(show: (text: string) => void) {
  const [home, setHome] = useState<KidHome | null>(null);
  const missions = useRef<Mission[]>([]);
  const pot = useRef<Pot | null>(null);
  const load = useCallback(async () => {
    const data = await api.kid();
    setHome(data);
    const current = seenNow(data.child.wallet, data.child.progress);
    const approved = freshlyApproved(missions.current, data.missions);
    const team = potNews(pot.current, data.pot);
    missions.current = data.missions;
    pot.current = data.pot;
    const news = [
      approved.length > 0 ? approvedNews(approved) : null,
      team,
      kidNews(readSeen(current), { wallet: data.child.wallet, progress: data.child.progress, events: data.events, period: rhythmWords(data.family).period }),
    ].filter((t) => t !== null);
    if (news.length > 0) {
      celebrate();
      if (approved.length > 0) chime();
      show(news.join(" "));
    }
    writeSeen(current);
  }, [show]);
  useEffect(() => {
    void load().catch(() => undefined);
    const t = setInterval(() => void load().catch(() => undefined), 20_000);
    return () => clearInterval(t);
  }, [load]);
  /** Après un versement de l'enfant, la cagnotte commune est déjà à jour : pas d'annonce en double au rechargement. */
  const sawPot = useCallback((next: Pot | null) => { pot.current = next; }, []);
  const setHero = useCallback((hero: Hero) => setHome((h) => (h ? { ...h, hero } : h)), []);
  return { home, load, sawPot, setHero };
}

/** Emmène le décor 3D au lieu de l'onglet, une fois l'enfant connu. */
function useScenery(home: KidHome | null, tab: KidTab): void {
  usePlace(home ? PLACES[tab] : "welcome", beaconPower(home?.child.week ?? null));
}

export function KidApp({ onLogout }: { onLogout: () => void }) {
  const toast = useToast();
  const { home, load, sawPot, setHero } = useKidHome(toast.show);
  const [buying, setBuying] = useState<Reward | null>(null);
  const [tab, setTab] = useState<KidTab>("world");
  const [progressOpen, setProgressOpen] = useState(false);
  // Chaque onglet s'ouvre en haut de page.
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  useScenery(home, tab);

  if (!home) {
    return <div className="page k-loading" role="status" aria-label="Chargement"><Mascot pose="sleep" size={140} /></div>;
  }
  const { child, family, events, redemptions } = home;

  const buy = async (r: Reward) => {
    try {
      await api.buy(r.id);
      localStorage.setItem(SEEN_KEY, String(child.wallet - priceOf(r)));
      celebrate();
      toast.show(`${r.title || artLabel(r.emoji)} : c'est acheté ! Papa ou maman va te le donner.`);
      setBuying(null);
      await load();
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Oups");
    }
  };
  const tick = async (m: Mission) => {
    try {
      if (m.status === null) await api.claimMission(m.id);
      else await api.cancelClaim(m.claimId ?? "");
      toast.show(m.status === null ? tickedText(family.autoClaims) : `Mission décochée : ${m.title}`);
      await load();
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Oups");
    }
  };
  const give = async (points: number) => {
    try {
      const done = await api.giveToPot(points);
      sawPot(done.pot);
      celebrate();
      toast.show(givenText(done.given, done.pot));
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
      <div className="page k-page" style={kidTint(child.color)}>
        <KidHeader child={child} onProgress={() => setProgressOpen(true)} />
        {tab === "world" && <KidWorld hero={home.hero ?? null} xp={child.progress.xp} onEnter={setTab} />}
        {tab === "home" && <HomeTab home={home} onPick={setBuying} onShop={() => setTab("shop")} onTick={(m) => void tick(m)} onGive={give} />}
        {tab === "hero" && <KidHero hero={home.hero ?? null} xp={child.progress.xp} onHero={setHero} show={toast.show} />}
        {tab === "shop" && <ShopTab home={home} onPick={setBuying} />}
        {tab === "history" && <HistoryTab events={events} jokers={family.jokers} onLogout={onLogout} />}
      </div>
      <KidTabbar tab={tab} onChange={setTab} />
      {buying && (
        <BuyModal reward={buying} child={child} family={family} until={rewardLock(buying, redemptions)} onClose={() => setBuying(null)}
          onBuy={() => void buy(buying)} onAim={() => void aim(buying)} />
      )}
      {progressOpen && <ProgressModal child={child} period={rhythmWords(family).period} onClose={() => setProgressOpen(false)} />}
      <Toast msg={toast.msg} onDone={toast.clear} />
    </>
  );
}

function KidHeader({ child, onProgress }: { child: Child; onProgress: () => void }) {
  return (
    <header className="k-header">
      <div className="k-id">
        <Avatar child={child} size={60} />
        <div className="k-hello">
          <h1>{child.name} !</h1>
          <LevelChip child={child} onOpen={onProgress} />
        </div>
      </div>
      <span className="k-wallet" aria-label={`Ma cagnotte : ${child.wallet} points`}>
        <Coin size={40} />
        {child.wallet}
      </span>
    </header>
  );
}

interface HomeTabProps { home: KidHome; onPick: (r: Reward) => void; onShop: () => void; onTick: (m: Mission) => void; onGive: (points: number) => Promise<void> }

function HomeTab({ home, onPick, onShop, onTick, onGive }: HomeTabProps) {
  const { child, family, rewards, events } = home;
  const week = child.week;
  const words = rhythmWords(family);
  // l'objectif est épinglé en haut : les envies montrent les autres récompenses
  const wishes = rewards.filter((r) => r.id !== child.targetRewardId);
  return (
    <div className="k-home">
      <WeekCard child={child} family={family} goal={rewards.find((r) => r.id === child.targetRewardId)} tip={savingsTip(home)} />
      <GoalCard home={home} onPick={onPick} onShop={onShop} />
      <Missions missions={home.missions} paused={!week || week.paused} auto={family.autoClaims} onClaim={onTick} onCancel={onTick} />
      <JokerCard jokers={week?.jokers} privilege={family.jokerPrivilege} daily={words.daily} />
      {home.streak && <StreakCard streak={home.streak} when={interestWhen(family)} />}
      <KidPot pot={home.pot} child={child} period={words.period} onGive={onGive} />
      <div className="k-col">
        <Wishes title="Mes envies" rewards={wishes.slice(0, HOME_WISHES)} child={child} redemptions={home.redemptions} onPick={onPick} />
        {wishes.length > HOME_WISHES && <button className="btn ghost block" onClick={onShop}>Voir toute la boutique</button>}
      </div>
      <section className="k-section k-col" aria-labelledby="k-week-title">
        <h2 id="k-week-title">{capitalize(words.now)}</h2>
        <EventList events={events.filter((e) => e.weekId === week?.id && !e.undone)} jokers={family.jokers} none={methodWords(family).none} />
        {child.lastWeek && (
          <p className="k-last">{words.last}, tu as gagné <b>{child.lastWeek.points}</b> points sur {child.lastWeek.max}.</p>
        )}
      </section>
    </div>
  );
}

/** Série de la semaine : une pastille par journée jouée (réussie ou ratée) et le bonus à la clé. */
function StreakCard({ streak, when }: { streak: NonNullable<KidHome["streak"]>; when: string }) {
  const good = streak.days.filter(Boolean).length;
  return (
    <section className={`k-streak${streak.alive ? "" : " lost"}`} aria-label="Ma série de la semaine">
      <Art value={artValue(streak.alive ? "mascot-cheer" : "mascot-think")} size={56} />
      <div className="k-streak-text">
        <ol className="k-dots" aria-label={`${good} bonnes journées sur ${streak.days.length}`}>
          {streak.days.map((ok, i) => <li key={i} className={ok ? "ok" : "ko"} />)}
        </ol>
        <p>{streakText(streak, when)}</p>
      </div>
    </section>
  );
}

/** Objectif épinglé en haut de l'écran : la récompense visée et sa tirelire qui se remplit. */
function GoalCard({ home, onPick, onShop }: { home: KidHome; onPick: (r: Reward) => void; onShop: () => void }) {
  const { child, family, rewards } = home;
  const goal = rewards.find((r) => r.id === child.targetRewardId);
  if (!goal) {
    if (rewards.length === 0) return null;
    return (
      <button type="button" className="k-goal empty" onClick={onShop}>
        <span className="k-goal-pic"><Art value={artValue("mascot-think")} size={112} /></span>
        <span className="k-goal-text">
          <span className="k-goal-title">Choisis ton objectif</span>
          <span className="k-goal-count">Ouvre la boutique et épingle la récompense qui te fait rêver.</span>
        </span>
      </button>
    );
  }
  const price = priceOf(goal);
  return (
    <button type="button" className="k-goal" aria-label={`Mon objectif : ${goal.title}`} onClick={() => onPick(goal)}>
      <span className="k-goal-pic"><RewardPic reward={goal} size={112} /></span>
      <span className="k-goal-text">
        <span className="k-goal-eyebrow">Mon objectif</span>
        <span className="k-goal-title">{goal.title}</span>
        <Bar value={child.wallet} max={price} />
        <span className="k-goal-count"><b>{Math.min(child.wallet, price)}</b> / {price} pts · {goalText(price, child.wallet, family)}</span>
      </span>
    </button>
  );
}

/** La boutique en trois vitesses : petits plaisirs, récompenses à attendre un peu, grands projets. */
function ShopTab({ home, onPick }: { home: KidHome; onPick: (r: Reward) => void }) {
  const { child, family, rewards, redemptions } = home;
  const groups = byTier(sortWishes(rewards, child.targetRewardId), family);
  if (groups.length === 0) return <Wishes title="La boutique" rewards={[]} child={child} redemptions={redemptions} onPick={onPick} />;
  return (
    <section className="k-section k-shop" aria-label="La boutique">
      <h2>La boutique</h2>
      {groups.map((g) => (
        <div key={g.tier} className="k-tier" role="group" aria-label={TIER_WORDS[g.tier].title}>
          <h3>{TIER_WORDS[g.tier].title} <span className="k-tier-hint">{TIER_WORDS[g.tier].hint}</span></h3>
          <div className="k-wishes">
            {g.rewards.map((r) => <WishCard key={r.id} reward={r} child={child} until={rewardLock(r, redemptions)} onPick={onPick} />)}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Le sentier vers l'objectif : la cagnotte fait avancer l'enfant, les points de la période s'affichent au départ. */
function WeekCard({ child, family, goal, tip }: { child: Child; family: Family; goal: Reward | undefined; tip: string | null }) {
  const week = child.week;
  const { period } = rhythmWords(family);
  if (!week) {
    return (
      <section className="k-week">
        <Mascot pose="sleep" size={96} bubble={`Ta ${period} commence bientôt. Pépite se repose en attendant !`} />
      </section>
    );
  }
  if (week.paused) {
    return (
      <section className="k-week">
        <Mascot pose="sleep" size={96} bubble={`Ta ${period} est en pause : pas de points à gagner pour l'instant. Ta cagnotte t'attend !`} />
      </section>
    );
  }
  const mood = week.jokers ? positiveMood(week.score, week.max, period) : weekMood(week.score, week.max, period);
  return (
    <section className="k-week">
      <div className="k-week-top">
        <h2>{mood.text}</h2>
        <div className="k-score" role="img" aria-label={`${week.score} sur ${week.max}`}>
          <p><span className="big-number">{week.score}</span> sur {week.max} points</p>
          <Pips value={week.score} max={week.max} />
        </div>
      </div>
      <Trail child={child} photo={assetUrl(child.avatarUrl)} share={goal ? pathShare(child.wallet, priceOf(goal)) : 0}
        end={goal ? { emoji: goal.emoji, url: assetUrl(goal.imageUrl) } : { emoji: artValue("rw-gift"), url: null }} />
      <div className="k-week-text">
        <Art value={artValue(`mascot-${mood.pose}`)} size={92} className="mascot-img" />
        <div>
        <p className="muted small">Bilan dans {countdown(week.endAt)} : tes points iront dans ta cagnotte.</p>
        <p className="muted small">Ta cagnotte vaut environ {pointsValue(child.wallet, family)}.</p>
        {tip && <p className="k-tip"><Art value={artValue("mascot-coins")} size={32} />{tip}</p>}
        </div>
      </div>
    </section>
  );
}

function RewardPic({ reward, size }: { reward: Reward; size: number }) {
  const url = assetUrl(reward.imageUrl);
  if (url) return <img className="k-photo" src={url} alt="" width={size} height={size} />;
  return <Art value={reward.emoji} size={size} />;
}

interface WishesProps { title: string; rewards: Reward[]; child: Child; redemptions: readonly Redemption[]; onPick: (r: Reward) => void }

function Wishes({ title, rewards, child, redemptions, onPick }: WishesProps) {
  return (
    <section className="k-section" aria-label={title}>
      <h2>{title}</h2>
      {rewards.length === 0 ? (
        <EmptyState pose="gift" title="Pas encore de récompense" text="Demande à papa ou maman d'en ajouter dans la boutique." />
      ) : (
        <div className="k-wishes">
          {rewards.map((r) => <WishCard key={r.id} reward={r} child={child} until={rewardLock(r, redemptions)} onPick={onPick} />)}
        </div>
      )}
    </section>
  );
}

/** Ce que dit la carte d'une envie : déjà prise (récompense limitée), achetable, ou combien il manque. */
export function wishStatus(price: number, wallet: number, until: number | null, now: number = Date.now()): { ok: boolean; text: string } {
  if (until !== null) return { ok: false, text: `Déjà pris ! Reviens ${comeBack(until, now)}` };
  if (canBuy(wallet, price)) return { ok: true, text: "Je peux l'avoir !" };
  return { ok: false, text: `Encore ${price - wallet} pts` };
}

function WishCard({ reward, child, until, onPick }: { reward: Reward; child: Child; until: number | null; onPick: (r: Reward) => void }) {
  const price = priceOf(reward);
  const status = wishStatus(price, child.wallet, until);
  const isTarget = child.targetRewardId === reward.id;
  return (
    <button type="button" className={`k-wish${status.ok ? " ok" : ""}${until !== null ? " locked" : ""}${isTarget ? " target" : ""}`} onClick={() => onPick(reward)}>
      {isTarget && <span className="k-flag">Mon objectif</span>}
      <span className="k-wish-pic"><RewardPic reward={reward} size={88} /></span>
      <span className="k-wish-title">{reward.title}</span>
      <Coin value={`${price} pts`} />
      {reward.boostPercent > 0 && <span className="k-boost">Coup de pouce −{reward.boostPercent} %</span>}
      {reward.cooldownDays > 0 && <span className="k-limit">{capitalize(limitLabel(reward.cooldownDays))}</span>}
      <span className={status.ok ? "k-can" : "k-left"}>{status.text}</span>
      <Bar value={child.wallet} max={price} />
    </button>
  );
}

function EventList({ events, jokers, none = "Aucun point perdu pour l'instant, bravo !", withDate = false }: { events: PointEvent[]; jokers: number; none?: string; withDate?: boolean }) {
  if (events.length === 0) {
    return <EmptyState pose="think" title="Rien pour l'instant" text={none} />;
  }
  return (
    <ul className="k-events">
      {events.map((e) => (
        <li key={e.id} className={`k-event${e.undone ? " undone" : ""}`}>
          <Art value={e.emoji} size={36} />
          <span className="k-event-label">
            {e.label}
            {withDate && <span className="muted small">{relativeTime(e.createdAt)}</span>}
          </span>
          <span className={deltaTone(e)}>{deltaLabel(e, jokers)}</span>
        </li>
      ))}
    </ul>
  );
}

function HistoryTab({ events, jokers, onLogout }: { events: PointEvent[]; jokers: number; onLogout: () => void }) {
  return (
    <section className="k-section">
      <h2>Mon histoire</h2>
      <EventList events={events} jokers={jokers} withDate />
      <button className="btn ghost small k-logout" onClick={onLogout}>Déconnecter cette tablette</button>
    </section>
  );
}

function KidTabbar({ tab, onChange }: { tab: KidTab; onChange: (t: KidTab) => void }) {
  return (
    <nav className="tabbar k-tabbar" aria-label="Navigation enfant">
      {TABS.map(([id, icon, label]) => (
        <button key={id} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => onChange(id)}>
          <span className="i"><Art value={artValue(icon)} size={34} /></span>{label}
        </button>
      ))}
    </nav>
  );
}

function BuyModal({ reward, child, family, until, onClose, onBuy, onAim }: {
  reward: Reward; child: Child; family: Family; until: number | null; onClose: () => void; onBuy: () => void; onAim: () => void;
}) {
  const price = priceOf(reward);
  return (
    <Modal title={reward.title} onClose={onClose}>
      <div className="k-buy-pic"><RewardPic reward={reward} size={140} /></div>
      {reward.description && <p className="muted">{reward.description}</p>}
      {reward.boostPercent > 0 && (
        <>
          <div className="k-buy-row k-buy-full"><span>Prix normal</span><span>{reward.costPoints} pts</span></div>
          <div className="k-buy-row k-buy-gift"><span>Coup de pouce de tes parents</span><span>−{reward.costPoints - price} pts</span></div>
        </>
      )}
      <div className="k-buy-row"><span>{reward.boostPercent > 0 ? "Ton prix" : "Prix"}</span><Coin value={`${price} pts`} /></div>
      <div className="k-buy-row"><span>Ta cagnotte</span><Coin value={`${child.wallet} pts`} /></div>
      {reward.cooldownDays > 0 && <div className="k-buy-row"><span>À prendre</span><span>{limitLabel(reward.cooldownDays)}</span></div>}
      <BuyAction price={price} child={child} family={family} until={until} onBuy={onBuy} />
      <button className="btn ghost block" onClick={onAim}>{child.targetRewardId === reward.id ? "Ce n'est plus mon objectif" : "C'est mon objectif"}</button>
    </Modal>
  );
}

/** Le bouton d'achat, ou Pépite qui explique pourquoi ce n'est pas encore possible. */
function BuyAction({ price, child, family, until, onBuy }: { price: number; child: Child; family: Family; until: number | null; onBuy: () => void }) {
  if (until !== null) return <Mascot pose="sleep" size={64} bubble={`Tu l'as déjà pris ! Tu pourras le reprendre ${comeBack(until)}.`} />;
  if (canBuy(child.wallet, price)) return <button className="btn mint block" onClick={onBuy}>Je l'achète !</button>;
  const wait = waitCount(afford(price, child.wallet, family));
  return <Mascot pose="think" size={64} bubble={`Il te manque ${price - child.wallet} points : environ ${wait} sans bêtise.`} />;
}
