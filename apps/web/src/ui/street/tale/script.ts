/** Le cahier des voix : tout ce qui est dit dans le jeu, avec le nom de son enregistrement et celui qui parle. */
import { BOSSES, IDS, speciesOf } from "../bestiaire/species";
import { choreText, ORDERS } from "../guide";
import { LEVELS, MISSIONS, NAMES, type Npc, voiceLines } from "../missions";
import type { Teller } from "../voice";
import { ERRANDS, NEW_HUNT, QUESTS, voiceOf } from "./chapters";
import { CHEER, FRESH } from "../quest";
import { goalFile, goalParts } from "../reading/aloud";
import { RESOURCES } from "../recolte/catalogue";
import { PLACE_NAMES } from "./places";
import { type SceneId, SCENES, sceneVoice } from "./scenes";
import { TOOL_IDS, TOOLS } from "../tools/tools";

export interface Spoken { file: string; who: Teller; text: string }

const quests = (): Spoken[] => QUESTS.flatMap((quest) => quest.steps.flatMap((step, n) => {
  if (step.do !== "talk") return [];
  const { who, lines, riddle, thanks } = step, told = (part: string | number, text: string): Spoken => ({ file: voiceOf(quest, n, part), who, text });
  return [...lines.map((text, i) => told(i + 1, text)), ...(riddle ? LEVELS.map((level) => told(level, riddle[level][0])) : []), ...(thanks ? [told("thanks", thanks)] : [])];
}));
const scenes = (): Spoken[] => (Object.keys(SCENES) as SceneId[]).flatMap((id) => SCENES[id].shots.flatMap(({ who, text }, n) => (who && text ? [{ file: sceneVoice(id, n), who, text }] : [])));
const errands = (): Spoken[] => ERRANDS.flatMap(({ ask }, i) => { const from = MISSIONS[i]?.from; return from ? [{ file: `m${i + 1}-need`, who: from, text: ask }] : []; });

export const script = (): Spoken[] => [...voiceLines(), ...errands(), ...quests(), ...scenes(), { file: "hunt-new", who: "hunter", text: NEW_HUNT }, { file: "hunt-thanks", who: "hunter", text: CHEER }];

/** Toutes les consignes du bandeau, sans leur compte : la guide les lit à voix haute. */
export function goals(): Spoken[] {
  const chore = (what: "gather" | "beat" | "fish", id: string): string => goalParts(choreText({ do: what, id, count: 1 } as Parameters<typeof choreText>[0], 0, FRESH))[0];
  const texts = [
    ...(Object.keys(NAMES) as Npc[]).map(ORDERS.talk), ...(Object.keys(PLACE_NAMES) as (keyof typeof PLACE_NAMES)[]).map(ORDERS.go), ...BOSSES.flatMap(({ name }) => [ORDERS.beat(name), ORDERS.giant(name)]),
    ...MISSIONS.flatMap((m) => [ORDERS.fetch(m), ORDERS.carry(m)]), ...TOOL_IDS.map(ORDERS.tool), ORDERS.hunter, ORDERS.home, ORDERS.back,
    chore("fish", ""), ...RESOURCES.map(({ id }) => chore("gather", id)), ...IDS.map((id) => `Chasse, ${speciesOf(id).name}`),
  ];
  return [...[...new Set(texts)].map((text): Spoken => ({ file: goalFile(text), who: "conteur", text })), ...TOOL_IDS.map((id): Spoken => ({ file: `outil-${id}`, who: "conteur", text: TOOLS[id].tip }))];
}
