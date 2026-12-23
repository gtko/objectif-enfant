/** Les techniques dans le livre du héros : celles que l'on connaît, celle du bouton, et où apprendre les autres. */
import { chooseSkill } from "../link";
import type { Save } from "../quest";
import { chapterName, isLearnt, SKILL_IDS, SKILLS, skillOf } from "./skills";

export function SkillList({ save }: { save: Save }) {
  const now = skillOf(save);
  return (
    <ul className="st-skills">
      {SKILL_IDS.map((id) => {
        const { name, note, rest, chapter } = SKILLS[id], known = isLearnt(save, id);
        return (
          <li key={id} className={now === id ? "mine" : ""}>
            <b className={id} aria-hidden="true" />
            <strong>{known ? name : "???"}</strong>
            <small>{known ? `${note}. Repos : ${rest} secondes.` : `À apprendre au chapitre ${chapter} : ${chapterName(id)}`}</small>
            {known && <button type="button" className="btn gold" disabled={now === id} aria-label={`Choisir : ${name}`} onClick={() => chooseSkill(id)}>{now === id ? "Prête" : "Choisir"}</button>}
          </li>
        );
      })}
    </ul>
  );
}
