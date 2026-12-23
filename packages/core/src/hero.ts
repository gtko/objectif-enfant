/**
 * Le héros de l'enfant : un personnage qui grandit avec l'expérience (un point gagné = une XP, voir levels.ts), combat des
 * monstres et dont on s'occupe (manger, dormir). Jamais de punition : il ne meurt pas, ne perd ni niveau ni victoire,
 * et ses combats ne rapportent aucun point : seules les bonnes actions le rendent plus fort.
 */
import { levelFor } from "./levels";

export const HERO_KINDS = ["ninja", "knight", "wizard", "fairy"] as const;
export type HeroKind = (typeof HERO_KINDS)[number];

export const isHeroKind = (value: string): value is HeroKind => (HERO_KINDS as readonly string[]).includes(value);

/** Niveau où commence chaque apparence du héros : l'indice 0 est la première. */
export const STAGE_LEVELS: readonly number[] = [1, 3, 5, 7, 10];
/** Une technique apprise par niveau, jusqu'à la dixième. */
export const SKILL_COUNT = 10;

/** Apparence du héros (1 à 5) selon son niveau. */
export const heroStage = (level: number): number => Math.max(1, STAGE_LEVELS.filter((from) => level >= from).length);

/** Nombre de techniques connues à ce niveau. */
export const skillsKnown = (level: number): number => Math.min(SKILL_COUNT, Math.max(1, Math.floor(level)));

/** Force d'un coup : chaque point gagné la fait monter. */
export const heroStrength = (xp: number): number => 10 + Math.max(0, Math.floor(xp));

/** Une technique frappe plus fort que le coup normal, et la dernière apprise est la plus forte. */
export const skillDamage = (xp: number): number => heroStrength(xp) * (2 + skillsKnown(levelFor(xp).level));

/** Coups normaux à donner pour recharger la technique. */
export const SKILL_CHARGE = 5;

export const MONSTER_KINDS = ["slime", "bat", "mushroom", "ghost", "golem"] as const;
export type MonsterKind = (typeof MONSTER_KINDS)[number];
/** XP de plus demandée par chaque monstre : une belle journée à 10 points en ouvre deux nouveaux. */
export const MONSTER_XP = 5;

export interface Monster {
  /** Rang du monstre, à partir de 0 : c'est aussi le nombre de victoires avant lui. */
  readonly rank: number;
  readonly kind: MonsterKind;
  /** Le dernier de chaque série de cinq est un chef, plus grand et plus résistant. */
  readonly boss: boolean;
  /** Série de cinq où il se trouve, à partir de 0 : elle change le décor et sa couleur. */
  readonly world: number;
  readonly hp: number;
  /** Expérience à avoir pour l'affronter. */
  readonly needXp: number;
}

export function monsterAt(rank: number): Monster {
  const n = Math.max(0, Math.floor(rank));
  const place = n % MONSTER_KINDS.length;
  const boss = place === MONSTER_KINDS.length - 1;
  const needXp = n * MONSTER_XP;
  return {
    rank: n, kind: MONSTER_KINDS[place] as MonsterKind, boss, world: Math.floor(n / MONSTER_KINDS.length),
    hp: heroStrength(needXp) * (boss ? 30 : 18), needXp,
  };
}

/** Même un héros devenu bien plus fort que le monstre doit donner quelques coups : un combat reste un combat. */
export const MIN_HITS = 8;
export const fightHp = (monster: Monster, xp: number): number => Math.max(monster.hp, heroStrength(xp) * MIN_HITS);

/** État gardé en base ; les jauges (0 à 100) valent à l'instant `updatedAt`. */
export interface HeroState {
  readonly victories: number;
  readonly fullness: number;
  readonly energy: number;
  readonly sleeping: boolean;
  readonly updatedAt: number;
}

export const GAUGE_MAX = 100;
/** Il faut un peu plus d'une journée pour avoir le ventre vide. */
export const HUNGER_MS = 15 * 60_000;
/** Une sieste complète dure une demi-heure ; éveillé, le héros récupère vingt fois moins vite. */
export const SLEEP_MS = 18_000;
export const REST_MS = 20 * SLEEP_MS;
export const MEAL = 25;
export const FIGHT_ENERGY = 20;
/** En dessous, le héros a trop faim pour combattre. */
export const HUNGRY = 20;

const gauge = (value: number): number => Math.min(GAUGE_MAX, Math.max(0, value));

export const newHero = (now: number): HeroState => ({ victories: 0, fullness: 60, energy: GAUGE_MAX, sleeping: false, updatedAt: now });

/** Le héros à l'instant `now` : la faim vient doucement, l'énergie remonte, et il se réveille tout seul une fois reposé. */
export function heroAt(state: HeroState, now: number): HeroState {
  const elapsed = Math.max(0, now - state.updatedAt);
  const energy = gauge(state.energy + elapsed / (state.sleeping ? SLEEP_MS : REST_MS));
  return {
    victories: state.victories, fullness: gauge(state.fullness - elapsed / HUNGER_MS), energy,
    sleeping: state.sleeping && energy < GAUGE_MAX, updatedAt: Math.max(now, state.updatedAt),
  };
}

/** Temps de sommeil qu'il reste avant d'être en pleine forme. */
export const sleepLeftMs = (state: HeroState): number => (state.sleeping ? Math.ceil((GAUGE_MAX - state.energy) * SLEEP_MS) : 0);

export type HeroRefusal = "asleep" | "full" | "rested" | "hungry" | "tired" | "too-strong" | "already-won";
export type HeroOutcome = { readonly ok: true; readonly state: HeroState } | { readonly ok: false; readonly why: HeroRefusal };

const no = (why: HeroRefusal): HeroOutcome => ({ ok: false, why });

export function feedHero(state: HeroState, now: number): HeroOutcome {
  const hero = heroAt(state, now);
  if (hero.sleeping) return no("asleep");
  if (hero.fullness > GAUGE_MAX - 5) return no("full");
  return { ok: true, state: { ...hero, fullness: gauge(hero.fullness + MEAL) } };
}

export function sleepHero(state: HeroState, now: number): HeroOutcome {
  const hero = heroAt(state, now);
  return hero.energy >= GAUGE_MAX ? no("rested") : { ok: true, state: { ...hero, sleeping: true } };
}

export const wakeHero = (state: HeroState, now: number): HeroOutcome => ({ ok: true, state: { ...heroAt(state, now), sleeping: false } });

/** Ce qui empêche le héros d'affronter son prochain monstre, ou null s'il est prêt. */
export function fightRefusal(hero: HeroState, xp: number): HeroRefusal | null {
  if (hero.sleeping) return "asleep";
  if (xp < monsterAt(hero.victories).needXp) return "too-strong";
  if (hero.fullness < HUNGRY) return "hungry";
  return hero.energy < FIGHT_ENERGY ? "tired" : null;
}

/** Victoire contre le monstre `rank` : comptée une seule fois, même si la tablette l'envoie deux fois. */
export function winFight(state: HeroState, fight: { rank: number; xp: number; now: number }): HeroOutcome {
  const hero = heroAt(state, fight.now);
  if (fight.rank !== hero.victories) return no("already-won");
  const why = fightRefusal(hero, fight.xp);
  if (why) return no(why);
  return { ok: true, state: { ...hero, victories: hero.victories + 1, energy: hero.energy - FIGHT_ENERGY } };
}
