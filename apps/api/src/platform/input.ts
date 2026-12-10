/** Lecture prudente des corps JSON. */
import { HTTPException } from "hono/http-exception";

export type Json = Record<string, unknown>;

export async function readJson(req: Request): Promise<Json> {
  try {
    const body: unknown = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Json;
  } catch {
    /* corps vide ou invalide */
  }
  throw new HTTPException(400, { message: "Corps JSON invalide" });
}

export function str(body: Json, key: string, opts: { max?: number; optional?: boolean } = {}): string | null {
  const value = body[key];
  if (value === undefined || value === null || value === "") {
    if (opts.optional) return null;
    throw new HTTPException(400, { message: `Champ requis : ${key}` });
  }
  if (typeof value !== "string") throw new HTTPException(400, { message: `Texte attendu : ${key}` });
  const trimmed = value.trim();
  if (trimmed.length > (opts.max ?? 200)) throw new HTTPException(400, { message: `Trop long : ${key}` });
  return trimmed;
}

export function reqStr(body: Json, key: string, max?: number): string {
  return str(body, key, max === undefined ? {} : { max }) as string;
}

export function int(body: Json, key: string, range: { min: number; max: number }, optional = false): number | null {
  const value = body[key];
  if (value === undefined || value === null) {
    if (optional) return null;
    throw new HTTPException(400, { message: `Nombre requis : ${key}` });
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < range.min || value > range.max) {
    throw new HTTPException(400, { message: `Nombre entier entre ${range.min} et ${range.max} attendu : ${key}` });
  }
  return value;
}

/** Liste d'entiers distincts, non vide, chacun dans l'intervalle (ex. jours de la semaine). */
export function intList(body: Json, key: string, range: { min: number; max: number }): number[] | null {
  const value = body[key];
  if (value === undefined || value === null) return null;
  const ok = Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === "number" && Number.isInteger(v) && v >= range.min && v <= range.max);
  if (!ok) throw new HTTPException(400, { message: `Liste d'entiers entre ${range.min} et ${range.max} attendue : ${key}` });
  return [...new Set(value as number[])];
}

export function notFound(what: string): never {
  throw new HTTPException(404, { message: `${what} introuvable` });
}
