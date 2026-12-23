/** La bulle du guide : un geste à la fois, montré par une petite main et lu à voix haute. Il lit aussi chaque nouvelle consigne. */
import { useEffect, useRef, useState } from "react";
import { radar, streetNow, isBusy } from "../link";
import type { Level } from "../missions";
import { goalFile, goalParts, readAloud } from "../reading/aloud";
import { isRecorded } from "../reading/beats";
import { Karaoke } from "../reading/Karaoke";
import { speaking } from "../voice";
import { type Coach as Mind, type Lesson, lessonOf, LESSONS, openCoach, showsWay, type Sight, startAt, watch } from "./lessons";

const KEY = "oe.rue.lecons", BEAT = 0.25;
const recall = (played: boolean): number => { try { return startAt(localStorage.getItem(KEY), played); } catch { return startAt(null, played); } };
const keep = (step: number): void => { try { localStorage.setItem(KEY, String(step)); } catch { /* mémoire interdite : on remontrera les gestes */ } };
/** Un doigt sur l'écran, ou une souris ? */
export const wordsOf = (lesson: Lesson): string => (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? lesson.touch : lesson.keys);

function look(goal: string): Sight {
  const hud = streetNow(), { hero, yaw, target } = radar;
  return { hero, yaw, goal, far: target ? Math.hypot(target.at.x - hero.x, target.at.z - hero.z) : null, near: hud.near !== null, talking: hud.line !== null, busy: isBusy(hud) || hud.foe !== null };
}
export function Coach({ goal, level, busy }: { goal: string; level: Level; busy: boolean }) {
  const [said] = goalParts(goal), { save } = streetNow(), mind = useRef<Mind | null>(null), told = useRef(""), [lesson, setLesson] = useState<Lesson | null>(null), [cheer, setCheer] = useState(false);
  useEffect(() => {
    mind.current ??= openCoach(recall(save.tale > 0 || save.mission > 0 || save.xp > 0));
    const beat = (): void => {
      const before = mind.current as Mind, now = watch(before, look(said), BEAT), next = lessonOf(now);
      mind.current = now;
      radar.trail = showsWay(now);
      setLesson(next);
      if (now.step > before.step) { keep(now.step); setCheer(true); }
      // Une seule voix à la fois : la leçon d'abord, puis la consigne ; on la redit à celui qui cherche.
      const words = next ? wordsOf(next) : said, key = `${words}|${now.lost}`;
      if (key === told.current || speaking() || isBusy(streetNow())) return;
      told.current = key;
      if (isRecorded(goalFile(words))) readAloud(words);
    };
    const timer = setInterval(beat, BEAT * 1000);
    return () => { clearInterval(timer); radar.trail = false; };
  }, [said, save]);
  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => setCheer(false), 1400);
    return () => clearTimeout(timer);
  }, [cheer, lesson]);
  if (busy || (!lesson && !cheer)) return null;
  if (cheer) return <p className="st-coach cheer" role="status"><b>Bravo !</b></p>;
  if (!lesson) return null;
  const words = wordsOf(lesson);
  return (
    <div className={`st-coach ${lesson.id}`} role="status">
      <i className="st-hand" aria-hidden="true" />
      <p><Karaoke text={words} file={goalFile(words)} level={level} /></p>
      <span aria-hidden="true">{LESSONS.map(({ id }) => <i key={id} className={id === lesson.id ? "on" : ""} />)}</span>
    </div>
  );
}
