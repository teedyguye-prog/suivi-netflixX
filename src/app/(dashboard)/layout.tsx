import React from "react";
import { isDatabaseConfigured } from "@/db";
import { ensureDatabaseReady } from "@/db/seed";
import { isAccessPasswordEnabled, isAuthorizedRequest } from "@/lib/auth";
import { PrivateAccessGate } from "@/components/PrivateAccessGate";
import { BusinessProvider } from "@/components/BusinessContext";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

function DatabaseSetupScreen({ errorMessage }: { errorMessage?: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07080b] px-4 py-12 text-zinc-100">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-950/90 p-6 shadow-2xl sm:p-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E50914]/40 bg-[#E50914]/10 px-3 py-1 text-xs font-semibold text-[#E50914]">
          NETFLIX BUSINESS MANAGER • Presque prêt
        </div>
        <h1 className="text-xl font-bold text-white sm:text-2xl">
          Le site est en ligne — connectez la base de données gratuite
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          {errorMessage
            ? "La connexion PostgreSQL a échoué. Vérifiez la variable DATABASE_URL dans votre hébergeur."
            : "Dernière étape (gratuite, 2 minutes) pour activer l'enregistrement de vos clients et abonnements :"}
        </p>

        {errorMessage && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-200">
            {errorMessage}
          </div>
        )}

        <ol className="mt-5 space-y-3 text-sm text-zinc-300">
          <li className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <span className="font-semibold text-white">
              1. Base PostgreSQL gratuite (Neon) :
            </span>{" "}
            dans votre projet <strong>Vercel</strong> → onglet{" "}
            <strong>Storage</strong> → <strong>Create Database</strong> →{" "}
            <strong>Neon</strong> (plan Free 0&nbsp;$) → cliquez{" "}
            <strong>Connect</strong>. (Ou créez une base sur{" "}
            <span className="font-mono text-zinc-200">neon.tech</span> et
            ajoutez <span className="font-mono text-zinc-200">DATABASE_URL</span>{" "}
            dans <strong>Settings → Environment Variables</strong>.)
          </li>
          <li className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <span className="font-semibold text-white">
              2. Mot de passe privé :
            </span>{" "}
            dans <strong>Settings → Environment Variables</strong>, ajoutez{" "}
            <span className="font-mono text-zinc-200">ACCESS_PASSWORD</span>{" "}
            avec votre code secret personnel.
          </li>
          <li className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
            <span className="font-semibold text-white">3. Redéployer :</span>{" "}
            allez dans l&apos;onglet <strong>Deployments</strong> → cliquez sur{" "}
            <strong>Redeploy</strong>, puis rechargez cette page.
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
