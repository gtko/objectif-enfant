/** Le boulier chinois à toucher du doigt. Les boules poussées contre la barre comptent. */
import { BEADS, type Board, ROD_NAMES, type Row, shouldMove } from "./abacus";

export type Bead = readonly [rod: number, row: Row, bead: number];
/** Place d'une boule sur sa tige : elle s'écarte d'un cran quand elle ne compte pas. */
export const slotOf = (row: Row, bead: number, on: boolean): number => (row === "fives" ? BEADS.fives - bead - (on ? 0 : 1) : bead + (on ? 0 : 1));
const WHERE: Readonly<Record<Row, string>> = { fives: "du haut", ones: "du bas" };

interface Props { board: Board; onTouch: (bead: Bead) => void; /** Nombre à atteindre : les boules à bouger brillent. */ goal: number | null; /** Boule que montre le doigt, pendant un cours. */ finger?: Bead | null }

/** Le doigt posé sur une boule ; il la suit quand elle bouge. */
function Finger({ board, bead: [i, row, bead] }: { board: Board; bead: Bead }) {
  const slot = slotOf(row, bead, bead < (board[i]?.[row] ?? 0)), col = board.length - 1 - i;
  return (
    <svg className="rf-finger" viewBox="0 0 46 58" aria-hidden="true" style={{ left: `calc(16px + var(--bead) * ${col * 2 + 1} + ${col * 10}px)`, top: `calc(${row === "fives" ? 28 : 38}px + var(--bead) * ${row === "fives" ? slot : slot + 3})` }}>
      <path d="M10 8a5 5 0 0 1 10 0v18l2-1a5 5 0 0 1 7 2 5 5 0 0 1 7 2 5 5 0 0 1 7 5v9c0 8-6 13-14 13h-4c-5 0-9-3-12-8L4 38a5 5 0 0 1 6-7z" fill="#ffe2c4" stroke="#4a2410" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}
export function Abacus({ board, onTouch, goal, finger = null }: Props) {
  const rods = board.map((rod, i) => ({ rod, i })).reverse();
  const beads = (row: Row, count: number, i: number) => Array.from({ length: BEADS[row] }, (_, bead) => {
    const on = bead < count, glow = goal !== null && shouldMove(board, goal, [i, row, bead]);
    return <button key={bead} type="button" className={`rf-bead${on ? " on" : ""}${glow ? " glow" : ""}`} style={{ top: `calc(var(--bead) * ${slotOf(row, bead, on)})` }} aria-pressed={on} aria-label={`${ROD_NAMES[i]}, boule ${WHERE[row]} ${bead + 1}`} onClick={() => onTouch([i, row, bead])} />;
  });
  return (
    <div className="rf-abacus" role="group" aria-label="Boulier chinois">
      {rods.map(({ rod, i }) => (
        <div key={i} className="rf-rod">
          <span className="rf-name">{ROD_NAMES[i]}</span>
          <div className="rf-fives">{beads("fives", rod.fives, i)}</div>
          <div className="rf-ones">{beads("ones", rod.ones, i)}</div>
          <b data-testid={`digit-${i}`}>{rod.fives * 5 + rod.ones}</b>
        </div>
      ))}
      {finger && <Finger board={board} bead={finger} />}
    </div>
  );
}
