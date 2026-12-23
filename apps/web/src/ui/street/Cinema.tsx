/** Pendant une cinématique : bandes noires, sous-titre et bouton pour passer. */
import { orders } from "./link";

export function Cinema({ text }: { text: string }) {
  return (
    <div className="st-film">
      <button type="button" onClick={() => { orders.skip = true; }}>Passer</button>
      {text && <p key={text} role="status">{text}</p>}
    </div>
  );
}
