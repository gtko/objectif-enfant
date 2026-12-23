/** Le boulier chinois : sur chaque tige, deux boules du haut qui valent 5 et cinq boules du bas qui valent 1. Règles pures. */
export type Row = "fives" | "ones";
/** Boules poussées contre la barre. */
export type Rod = Readonly<Record<Row, number>>;
/** Tige 0 = unités, 1 = dizaines, 2 = centaines. */
export type Board = readonly Rod[];
export const BEADS: Readonly<Record<Row, number>> = { fives: 2, ones: 5 };
export const ROD_NAMES = ["unités", "dizaines", "centaines"] as const;

/** Pose un nombre avec le moins de boules possible. */
export const boardOf = (value: number, rods: number): Board =>
  Array.from({ length: rods }, (_, i) => { const digit = Math.floor(value / 10 ** i) % 10; return { fives: digit >= 5 ? 1 : 0, ones: digit % 5 }; });
export const valueOf = (board: Board): number => board.reduce((sum, { fives, ones }, i) => sum + (fives * 5 + ones) * 10 ** i, 0);

/** Touche une boule : elle va contre la barre avec celles qui la précèdent, ou s'en éloigne avec celles qui la suivent. La boule 0 est la plus proche de la barre. */
export function touch(board: Board, rod: number, row: Row, bead: number): Board {
  return board.map((r, i) => (i === rod ? { ...r, [row]: bead < r[row] ? bead : bead + 1 } : r));
}
/** Faut-il bouger cette boule pour arriver au nombre voulu ? */
export function shouldMove(board: Board, goal: number, [rod, row, bead]: readonly [number, Row, number]): boolean {
  const now = board[rod]?.[row] ?? 0, want = boardOf(goal, board.length)[rod]?.[row] ?? 0;
  return bead < now !== bead < want;
}
