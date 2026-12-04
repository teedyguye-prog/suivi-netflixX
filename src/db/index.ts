import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export function resolveDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NETLIFY_DATABASE_URL
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(resolveDatabaseUrl()?.trim());
}

function isLocalDatabase(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    return (
      u.hostname === "127.0.0.1" ||
      u.hostname === "localhost" ||
      u.hostname === "::1"
    );
  } catch {
    return urlStr.includes("127.0.0.1") || urlStr.includes("localhost");
  }
}

function normalizeConnectionString(urlStr: string): string {
  // Compatibilité Neon Pooler, Supabase Transaction Pooler & PostgreSQL Cloud
  if (isLocalDatabase(urlStr)) return urlStr;
  try {
    const u = new URL(urlStr);
    u.searchParams.delete("sslmode");
    return u.toString();
  } catch {
    return urlStr;
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __nbmPgPool?: Pool;
  __nbmDrizzleDb?: NodePgDatabase<typeof schema>;
};

function getRealPool(): Pool {
  if (globalForDb.__nbmPgPool) {
    return globalForDb.__nbmPgPool;
  }

  const url = resolveDatabaseUrl();
  if (!url) {
    throw new Error(
      "DATABASE_URL est manquante. Ajoutez votre chaîne de connexion PostgreSQL (Neon) dans les variables d'environnement Vercel ou Netlify."
    );
  }

  const isLocal = isLocalDatabase(url);
  const created = new Pool({
    connectionString: normalizeConnectionString(url),
    max: 10,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 10000,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });

  globalForDb.__nbmPgPool = created;
  return created;
}

function getRealDb(): NodePgDatabase<typeof schema> {
  if (globalForDb.__nbmDrizzleDb) {
    return globalForDb.__nbmDrizzleDb;
  }

  const created = drizzle(getRealPool(), { schema });
  globalForDb.__nbmDrizzleDb = created;
  return created;
}

// Initialisation paresseuse : permet à `next build` sur Vercel/Netlify
// d'analyser les routes sans exiger DATABASE_URL à l'étape de compilation.
export const pool: Pool = new Proxy({} as Pool, {
  get(_target, prop) {
    if (prop === "then") return undefined;
    const instance = getRealPool();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export const db: NodePgDatabase<typeof schema> = new Proxy(
  {} as NodePgDatabase<typeof schema>,
  {
    get(_target, prop) {
      if (prop === "then") return undefined;
      const instance = getRealDb();
      const value = Reflect.get(instance, prop, instance);
      return typeof value === "function" ? value.bind(instance) : value;
    },
  }
);

export * from "./schema";
