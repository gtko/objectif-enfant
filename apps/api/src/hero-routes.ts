import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { feedHero, isHeroKind, sleepHero, wakeHero, winFight, type HeroOutcome, type HeroRefusal, type HeroState } from "@objectif-enfant/core";
import type { AppEnv } from "./env";
import { requireChild } from "./auth-middleware";
import { int, notFound, readJson, reqStr } from "./platform/input";
import { chooseHero, findHero, heroState, heroView, saveHero } from "./platform/hero";
import { findChild } from "./platform/views";
import type { ChildRow } from "./platform/rows";

export const REFUSALS: Readonly<Record<HeroRefusal, string>> = {
  asleep: "Chut, ton héros dort !",
  full: "Ton héros n'a plus faim",
  rested: "Ton héros est en pleine forme, il n'a pas sommeil",
  hungry: "Ton héros a trop faim pour combattre : donne-lui à manger",
  tired: "Ton héros est fatigué : fais-le dormir un peu",
  "too-strong": "Ce monstre est encore trop fort : gagne des points pour faire grandir ton héros",
  "already-won": "Ce monstre est déjà battu",
};

async function me(c: Context<AppEnv>): Promise<ChildRow> {
  const s = c.get("session");
  return (s.childId ? await findChild(c.env.DB, s.familyId, s.childId) : null) ?? notFound("Enfant");
}

async function act(c: Context<AppEnv>, child: ChildRow, decide: (state: HeroState, now: number) => HeroOutcome) {
  const db = c.env.DB;
  const row = (await findHero(db, child.id)) ?? notFound("Héros");
  const done = decide(heroState(row), c.get("now"));
  if (!done.ok) throw new HTTPException(409, { message: REFUSALS[done.why] });
  if (!(await saveHero(db, row, done.state))) throw new HTTPException(409, { message: "Doucement ! Réessaie" });
  return c.json({ hero: await heroView(db, child.id, c.get("now")) });
}

/** Tablette : l'enfant choisit son héros, s'en occupe et lui fait battre des monstres. Rien ici ne touche à ses points. */
export const kidHeroRoutes = new Hono<AppEnv>()
  .use(requireChild)
  .post("/", async (c) => {
    const child = await me(c);
    const body = await readJson(c.req.raw);
    const kind = reqStr(body, "kind", 16);
    if (!isHeroKind(kind)) throw new HTTPException(400, { message: "Personnage inconnu" });
    const name = reqStr(body, "name", 20);
    if (!name) throw new HTTPException(400, { message: "Donne un nom à ton héros" });
    await chooseHero(c.env.DB, { childId: child.id, kind, name, now: c.get("now") });
    return c.json({ hero: await heroView(c.env.DB, child.id, c.get("now")) }, 201);
  })
  .post("/feed", async (c) => act(c, await me(c), feedHero))
  .post("/sleep", async (c) => act(c, await me(c), sleepHero))
  .post("/wake", async (c) => act(c, await me(c), wakeHero))
  .post("/win", async (c) => {
    const child = await me(c);
    const rank = int(await readJson(c.req.raw), "rank", { min: 0, max: 1_000_000 }) as number;
    return act(c, child, (state, now) => winFight(state, { rank, xp: child.xp, now }));
  });
