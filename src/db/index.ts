import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const PRIORITY_DB_ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "NEON_DATABASE_URL",
  "NEON_POSTGRES_URL",
  "STORAGE_DATABASE_URL",
  "STORAGE_POSTGRES_URL",
  "STORAGE_URL",
  "POSTGRES_PRISMA_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
  "NETLIFY_DATABASE_URL",
  "NETLIFY_DATABASE_URL_UNPOOLED",
];

function extractPostgresUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  if (
    trimmed.startsWith("postgres://") ||
    trimmed.startsWith("postgresql://")
  ) {
    return trimmed;
  }
  // Tolère un copier-coller de type `psql 'postgresql://...'` ou `DATABASE_URL="postgresql://..."`
  const match = trimmed.match(/postgres(?:ql)?:\/\/[^\s"']+/i);
  return match ? match[0] : undefined;
}

export function resolveDatabaseUrl(): string | undefined {
  for (const key of PRIORITY_DB_ENV_KEYS) {
    const extracted = extractPostgresUrl(process.env[key]);
    if (extracted) return extracted;
  }

  // Détection automatique si Vercel Storage / Neon a ajouté un préfixe personnalisé
  const candidates: string[] = [];
  for (const [, val] of Object.entries(process.env)) {
    const extracted = extractPostgresUrl(val);
    if (extracted) {
      candidates.push(extracted);
    }
  }
  if (candidates.length > 0) {
    return candidates.find((u) => u.includes("-pooler")) ?? candidates[0];
  }

  return undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(resolveDatabaseUrl());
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
