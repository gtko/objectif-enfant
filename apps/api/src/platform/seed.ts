/** Contenu de départ d'une nouvelle famille : règles, bonnes actions et récompenses. */
import { suggestCost } from "@objectif-enfant/core";
import { newId, stmt } from "./db";

const RULES: ReadonlyArray<[string, string, number]> = [
  ["Écran sans permission", "📱", 1],
  ["Gros mot ou impolitesse", "🙊", 1],
  ["Dispute ou bagarre", "🥊", 2],
  ["Ne pas écouter / désobéir", "🙉", 1],
  ["Chambre pas rangée", "🧦", 1],
];
const BONUSES: ReadonlyArray<[string, string, number]> = [
  ["Aide à la maison", "🧹", 1],
  ["Devoirs faits tout seul", "📚", 1],
  ["Gentil avec son frère ou sa sœur", "💛", 1],
];
/** [titre, emoji, valeur réelle en centimes ou null, coût fixe si pas de valeur réelle, description] */
const REWARDS: ReadonlyArray<[string, string, number | null, number, string]> = [
  ["800 Robux", "🟥", 999, 0, "Pour Roblox (prix indicatif 9,99 €)"],
  ["1 720 Minecoins", "⛏️", 999, 0, "Pour Minecraft (prix indicatif 9,99 €)"],
  ["1 000 V-Bucks", "🦙", 899, 0, "Pour Fortnite (prix indicatif 8,99 €)"],
  ["Installer un nouveau jeu", "🕹️", null, 150, "Un jeu au choix (validé par les parents)"],
  ["Après-midi jeu vidéo au choix", "🎮", null, 60, "Tout l'après-midi sur le jeu de ton choix"],
  ["Soirée film au choix", "🍿", null, 40, "Tu choisis le film, on le regarde tous ensemble"],
  ["Choisir le repas du soir", "🍕", null, 30, "Le menu, c'est toi qui décides"],
];

export function seedStatements(db: D1Database, familyId: string, centsPerPoint: number, now: number): D1PreparedStatement[] {
  const behaviors = [
    ...RULES.map(([t, e, p], i) => ({ kind: "rule", t, e, p, i })),
    ...BONUSES.map(([t, e, p], i) => ({ kind: "bonus", t, e, p, i })),
  ].map(({ kind, t, e, p, i }) =>
    stmt(db, "INSERT INTO behaviors (id, family_id, kind, title, emoji, points, sort, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      newId(), familyId, kind, t, e, p, i, now),
  );
  const rewards = REWARDS.map(([t, e, cents, fixed, d], i) =>
    stmt(db, "INSERT INTO rewards (id, family_id, title, description, emoji, cost_points, real_cents, sort, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      newId(), familyId, t, d, e, cents === null ? fixed : suggestCost(cents, centsPerPoint), cents, i, now),
  );
  return [...behaviors, ...rewards];
}
