import React from "react";
import { isDatabaseConfigured } from "@/db";
import { ensureDatabaseReady } from "@/db/seed";
import { isAccessPasswordEnabled, isAuthorizedRequest } from "@/lib/auth";
import { PrivateAccessGate } from "@/components/PrivateAccessGate";
import { BusinessProvider } from "@/components/BusinessContext";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

function DatabaseSetupScreen({ errorMessage }: { errorMessage?: string }) {
  const vercelProject =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    "non détecté";
  const vercelEnv = process.env.VERCEL_ENV || process.env.NODE_ENV || "inconnu";
  const hasPassword = isAccessPasswordEnabled();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07080b] px-4 py-12 text-zinc-100">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-950/90 p-6 shadow-2xl sm:p-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E50914]/40 bg-[#E50914]/10 px-3 py-1 text-xs font-semibold text-[#E50914]">
          NETFLIX BUSINESS MANAGER • Diagnostic Vercel
        </div>
        <h1 className="text-xl font-bold text-white sm:text-2xl">
          Le site est en ligne — base PostgreSQL non détectée sur ce projet
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          {errorMessage
            ? "La connexion PostgreSQL a échoué. Vérifiez la variable DATABASE_URL dans Vercel."
            : "Ce déploiement ne reçoit actuellement aucune variable PostgreSQL (DATABASE_URL)."}
        </p>

        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/80 p-3.5 text-xs text-zinc-300 space-y-1">
          <div>
            <span className="text-zinc-500">Domaine Vercel actif :</span>{" "}
            <span className="font-mono text-white">{vercelProject}</span>{" "}
            <span className="text-zinc-500">({vercelEnv})</span>
          </div>
          <div>
            <span className="text-zinc-500">ACCESS_PASSWORD détecté :</span>{" "}
            <span className="font-semibold text-white">
              {hasPassword ? "Oui ✅" : "Non ❌"}
            </span>
          </div>
          <div>
            <span className="text-zinc-500">Base PostgreSQL (Neon) :</span>{" "}
            <span className="font-semibold text-amber-400">
              {errorMessage ? "Erreur de connexion ⚠️" : "Non liée à ce projet ❌"}
            </span>
          </div>
        </div>

        {errorMessage && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-200">
            {errorMessage}
          </div>
        )}

        <ol className="mt-5 space-y-3 text-sm text-zinc-300">
          <li className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <span className="font-semibold text-white">
              1. Relier Neon au bon projet Vercel :
            </span>{" "}
            dans Vercel → onglet <strong>Storage</strong> → cliquez sur votre
            base <strong>Neon</strong> → cliquez sur{" "}
            <strong>Connect Project</strong> → sélectionnez ce projet, cochez{" "}
            <strong>Production + Preview + Development</strong>, puis validez.
          </li>
          <li className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <span className="font-semibold text-white">
              2. Vérifier Settings → Environment Variables :
            </span>{" "}
            assurez-vous que <span className="font-mono text-zinc-200">DATABASE_URL</span>{" "}
            et <span className="font-mono text-zinc-200">ACCESS_PASSWORD</span>{" "}
            apparaissent bien dans la liste de <strong>ce</strong> projet.
          </li>
          <li className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <span className="font-semibold text-white">3. Redéployer :</span>{" "}
            onglet <strong>Deployments</strong> → cliquez sur <strong>⋯</strong>{" "}
            à droite du premier déploiement → <strong>Redeploy</strong>.
          </li>
        </ol>
      </div>
    </main>
  );
}

export default async function DashboardGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isDatabaseConfigured()) {
    return <DatabaseSetupScreen />;
  }

  try {
    await ensureDatabaseReady();
  } catch (err) {
    console.error("Database initialization error:", err);
    const message =
      err instanceof Error
        ? err.message
        : "Impossible de joindre la base PostgreSQL.";
    return <DatabaseSetupScreen errorMessage={message} />;
  }

  const lockEnabled = isAccessPasswordEnabled();
  const initialAuthenticated = await isAuthorizedRequest();

  return (
    <PrivateAccessGate
      lockEnabled={lockEnabled}
      initialAuthenticated={initialAuthenticated}
    >
      <BusinessProvider>
        <AppShell>{children}</AppShell>
      </BusinessProvider>
    </PrivateAccessGate>
  );
}
