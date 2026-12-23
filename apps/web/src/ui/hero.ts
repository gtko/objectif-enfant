/** Les mots du héros : noms des personnages, de leurs techniques, des monstres, et ce que l'écran en dit. */
import {
  fightRefusal, heroStage, heroStrength, levelFor, levelFloor, monsterAt, skillsKnown, STAGE_LEVELS, type HeroKind, type HeroRefusal, type Monster, type MonsterKind,
} from "@objectif-enfant/core";
import type { Hero } from "../data/types";
import { plural } from "./format";

export interface HeroWords {
  readonly name: string;
  readonly pitch: string;
  /** Un titre par apparence. */
  readonly titles: readonly string[];
  /** Une technique par niveau. */
  readonly skills: readonly string[];
}

export const HERO_WORDS: Readonly<Record<HeroKind, HeroWords>> = {
  ninja: {
    name: "Ninja", pitch: "Rapide et silencieux",
    titles: ["Apprenti de l'ombre", "Ninja du clan rouge", "Lame d'acier", "Maître des deux sabres", "Légende de l'orage"],
    skills: ["Coup éclair", "Pas de l'ombre", "Pluie d'étoiles", "Clone de fumée", "Sabre du vent", "Double lame", "Souffle du dragon", "Tempête noire", "Foudre bleue", "Lame de légende"],
  },
  knight: {
    name: "Chevalier", pitch: "Courageux et solide",
    titles: ["Écuyer du village", "Garde du château", "Chevalier du royaume", "Champion ailé", "Paladin d'or"],
    skills: ["Coup d'épée", "Charge du bouclier", "Garde de fer", "Frappe tournoyante", "Cri de guerre", "Marteau du roi", "Mur de lumière", "Épée de feu", "Jugement royal", "Aube dorée"],
  },
  wizard: {
    name: "Mage", pitch: "Malin et mystérieux",
    titles: ["Élève sorcier", "Mage de la tour", "Gardien des cristaux", "Archimage", "Seigneur des étoiles"],
    skills: ["Étincelle", "Boule de feu", "Pic de glace", "Éclair violet", "Bouclier magique", "Tourbillon", "Pluie de cristaux", "Porte des mondes", "Météore", "Nuit étoilée"],
  },
  fairy: {
    name: "Fée", pitch: "Vive et lumineuse",
    titles: ["Fée des bois", "Fée des fleurs", "Gardienne de la forêt", "Fée couronnée", "Reine de l'aurore"],
    skills: ["Poussière dorée", "Souffle de pollen", "Ronces", "Danse des feuilles", "Chant de la source", "Flèche de lune", "Vent d'été", "Colère de la forêt", "Pluie d'aurore", "Lumière éternelle"],
  },
};

const MONSTER_NAMES: Readonly<Record<MonsterKind, string>> = { slime: "Gloutongelée", bat: "Croc-de-nuit", mushroom: "Champi-grognon", ghost: "Hurlevent", golem: "Golem" };
export const WORLD_NAMES: readonly string[] = ["la forêt", "les glaces", "le volcan", "la brume", "les ruines"];

export function monsterName(m: Pick<Monster, "kind" | "world" | "boss">): string {
  const where = WORLD_NAMES[m.world % WORLD_NAMES.length] as string;
  const of = where.startsWith("les ") ? `des ${where.slice(4)}` : where.startsWith("le ") ? `du ${where.slice(3)}` : `de ${where}`;
  return m.boss ? `Roi Golem ${of}` : `${MONSTER_NAMES[m.kind]} ${of}`;
}

export interface SkillView { readonly name: string; readonly level: number; readonly known: boolean }

export interface HeroSheet {
  readonly level: number;
  readonly stage: number;
  readonly title: string;
  readonly strength: number;
  readonly skills: readonly SkillView[];
  /** La technique la plus forte, celle du bouton de combat. */
  readonly best: string;
  /** Prochaine apparence, ou null à la dernière. */
  readonly next: { readonly title: string; readonly level: number; readonly points: number } | null;
}

/** Fiche du héros, tirée de son personnage et de l'expérience de l'enfant. */
export function heroSheet(kind: HeroKind, xp: number): HeroSheet {
  const words = HERO_WORDS[kind];
  const { level } = levelFor(xp);
  const stage = heroStage(level);
  const known = skillsKnown(level);
  const nextLevel = STAGE_LEVELS[stage];
  return {
    level, stage, title: words.titles[stage - 1] as string, strength: heroStrength(xp),
    skills: words.skills.map((name, i) => ({ name, level: i + 1, known: i < known })), best: words.skills[known - 1] as string,
    next: nextLevel === undefined ? null : { title: words.titles[stage] as string, level: nextLevel, points: levelFloor(nextLevel) - xp },
  };
}

const SHORT: Readonly<Partial<Record<HeroRefusal, string>>> = {
  asleep: "Chut… ton héros reprend des forces.",
  hungry: "Trop faim pour combattre : donne à manger à ton héros.",
  tired: "Plus assez d'énergie : fais dormir ton héros un peu.",
};

/** Ce que dit la carte de combat : prêt, ou ce qu'il faut faire avant. */
export function fightStatus(hero: Hero, xp: number): { ready: boolean; text: string } {
  const monster = monsterAt(hero.victories);
  const why = fightRefusal({ ...hero, updatedAt: 0 }, xp);
  if (why === null) return { ready: true, text: monster.boss ? "Un chef barre la route !" : "Un adversaire t'attend au bord du chemin." };
  if (why === "too-strong") return { ready: false, text: `Encore trop fort ! Gagne ${plural(monster.needXp - xp, "point")} pour pouvoir l'affronter.` };
  return { ready: false, text: SHORT[why] ?? "" };
}

/** Humeur affichée sous le nom du héros. */
export function heroMood(hero: Pick<Hero, "sleeping" | "fullness" | "energy" | "sleepLeftMs">): string {
  if (hero.sleeping) return `Encore ${plural(Math.max(1, Math.ceil(hero.sleepLeftMs / 60_000)), "minute")} de sommeil`;
  if (hero.fullness < 20) return "Un ventre qui gargouille…";
  if (hero.energy < 20) return "Grosse fatigue, une sieste ferait du bien";
  return hero.fullness < 60 ? "Un petit creux" : "En pleine forme !";
}

/** Annonce d'un nouveau niveau : la technique apprise, et la nouvelle apparence s'il y en a une. */
export function evolutionNews(kind: HeroKind, before: number, xp: number): { evolved: boolean; title: string; skills: string[] } | null {
  const sheet = heroSheet(kind, xp);
  if (sheet.level <= before) return null;
  return {
    evolved: sheet.stage > heroStage(before), title: sheet.title,
    skills: sheet.skills.filter((s) => s.known && s.level > before).map((s) => s.name),
  };
}
