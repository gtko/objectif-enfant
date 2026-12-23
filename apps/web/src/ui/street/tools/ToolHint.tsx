/** Une ressource que l'on ne peut pas encore récolter : quel outil il faut, et où le trouver. */
import { TOOLS, type ToolId } from "./tools";

export function ToolHint({ tool }: { tool: ToolId }) {
  return <p className="st-need" role="status"><img src={`/rue/objets/outil-${tool}.webp`} alt="" width={56} height={56} /><span>Il te faut <strong>{TOOLS[tool].name}</strong>.<br />Demande à la forge !</span></p>;
}
