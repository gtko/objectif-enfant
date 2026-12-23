/** Le boulier chinois à toucher du doigt. Les boules poussées contre la barre comptent. */
import { BEADS, type Board, ROD_NAMES, type Row, shouldMove } from "./abacus";

export type Bead = readonly [rod: number, row: Row, bead: number];
/** Place d'une boule sur sa tige : elle s'écarte d'un cran quand elle ne compte pas. */
export const slotOf = (row: Row, bead: number, on: boolean): number => (row === "fives" ? BEADS.fives - bead - (on ? 0 : 1) : bead + (on ? 0 : 1));
const WHERE: Readonly<Record<Row, string>> = { fives: "du haut", ones: "du bas" };

interface Props { board: Board; onTouch: (bead: Bead) => void; /** Nombre à atteindre : les boules à bouger brillent. */ goal: number | null }
export function Abacus({ board, onTouch, goal }: Props) {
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
    </div>
  );
}
