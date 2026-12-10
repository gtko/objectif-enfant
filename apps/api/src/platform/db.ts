/** Accès D1 : petits utilitaires typés. */
export type Param = string | number | null;

export async function all<T>(db: D1Database, sql: string, ...params: Param[]): Promise<T[]> {
  const res = await db.prepare(sql).bind(...params).all<T>();
  return res.results;
}

export async function first<T>(db: D1Database, sql: string, ...params: Param[]): Promise<T | null> {
  return db.prepare(sql).bind(...params).first<T>();
}

export async function run(db: D1Database, sql: string, ...params: Param[]): Promise<number> {
  const res = await db.prepare(sql).bind(...params).run();
  return res.meta.changes ?? 0;
}

export function stmt(db: D1Database, sql: string, ...params: Param[]): D1PreparedStatement {
  return db.prepare(sql).bind(...params);
}

export const newId = (): string => crypto.randomUUID();
