/** Le cahier des voix : tout ce qui est dit dans le jeu, avec le nom de son enregistrement et celui qui parle. */
import { LEVELS, MISSIONS, voiceLines } from "../missions";
import type { Teller } from "../voice";
import { ERRANDS, NEW_HUNT, QUESTS, voiceOf } from "./chapters";
import { CHEER } from "../quest";
import { type SceneId, SCENES, sceneVoice } from "./scenes";

export interface Spoken { file: string; who: Teller; text: string }

const quests = (): Spoken[] => QUESTS.flatMap((quest) => quest.steps.flatMap((step, n) => {
  if (step.do !== "talk") return [];
  const { who, lines, riddle, thanks } = step, told = (part: string | number, text: string): Spoken => ({ file: voiceOf(quest, n, part), who, text });
  return [...lines.map((text, i) => told(i + 1, text)), ...(riddle ? LEVELS.map((level) => told(level, riddle[level][0])) : []), ...(thanks ? [told("thanks", thanks)] : [])];
}));
const scenes = (): Spoken[] => (Object.keys(SCENES) as SceneId[]).flatMap((id) => SCENES[id].shots.flatMap(({ who, text }, n) => (who && text ? [{ file: sceneVoice(id, n), who, text }] : [])));
const errands = (): Spoken[] => ERRANDS.flatMap(({ ask }, i) => { const from = MISSIONS[i]?.from; return from ? [{ file: `m${i + 1}-need`, who: from, text: ask }] : []; });

export const script = (): Spoken[] => [...voiceLines(), ...errands(), ...quests(), ...scenes(), { file: "hunt-new", who: "hunter", text: NEW_HUNT }, { file: "hunt-thanks", who: "hunter", text: CHEER }];
