export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  ASSETS: Fetcher;
}

export interface Session {
  kind: "parent" | "child";
  familyId: string;
  parentId: string | null;
  childId: string | null;
}

export type AppEnv = { Bindings: Env; Variables: { session: Session; now: number } };
