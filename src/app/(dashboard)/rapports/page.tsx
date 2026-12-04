"use client";

import React, { useRef, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Download,
  Upload,
  History,
  Database,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import { exportBusinessToExcel, exportBusinessToPDF } from "@/lib/exports";
import { formatDateTimeFr } from "@/lib/dates";
import { authFetch } from "@/lib/client-auth";

export default function ReportsPage() {
  const { snapshot, refresh, showToast } = useBusiness();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [logFilter, setLogFilter] = useState<string>("all");

  if (!snapshot) return null;

  const handleResetAll = async () => {
    if (
      !window.confirm(
        "Voulez-vous vraiment repartir à zéro ? Tous les clients, abonnements, recettes et dépenses actuels seront supprimés définitivement (vos tarifs et paramètres seront conservés)."
      )
    ) {
      return;
    }

    setResetting(true);
    try {
      const res = await authFetch("/api/backup/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur remise à zéro");
      showToast("Toutes les données ont été remises à zéro !");
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur lors de la remise à zéro.",
        "error"
      );
    } finally {
      setResetting(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await authFetch("/api/backup");
      if (!res.ok) throw new Error("Erreur export");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `netflix-business-backup-${snapshot.today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Sauvegarde JSON téléchargée avec succès.");
    } catch {
      showToast("Erreur lors du téléchargement de la sauvegarde.", "error");
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !window.confirm(
        "Attention : la restauration remplace les clients, abonnements, recettes et dépenses actuels par ceux du fichier. Continuer ?"
      )
    ) {
      e.target.value = "";
      return;
    }

    setRestoring(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text);

      const res = await authFetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur restauration");

      showToast(
        `Sauvegarde restaurée : ${data.restored.clients} clients et ${data.restored.payments} recettes.`
      );
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Fichier JSON invalide ou corrompu.",
        "error"
      );
    } finally {
      setRestoring(false);
      e.target.value = "";
    }
  };

  const filteredLogs = snapshot.recentLogs.filter((l) =>
    logFilter === "all" ? true : l.entityType === logFilter
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">
          Rapports, Exports &amp; Sauvegardes
        </h1>
        <p className="mt-0.5 text-xs text-zinc-400">
          Exportez votre comptabilité en Excel ou PDF, sauvegardez/restaurez vos données et consultez le journal d&apos;audit.
        </p>
      </div>

      {/* Export & Backup Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Excel */}
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-bold text-white">
              Export Excel (.xlsx)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Classeur complet avec 4 onglets : Synthèse financière, Clients &amp; Abonnements, Recettes et Dépenses en FCFA.
            </p>
          </div>

          <button
            onClick={() => {
              exportBusinessToExcel(snapshot);
              showToast("Fichier Excel généré avec succès.");
            }}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            <Download className="h-4 w-4" />
            Télécharger Excel (.xlsx)
          </button>
        </div>

        {/* PDF */}
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E50914]/15 text-[#E50914]">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-bold text-white">
              Rapport PDF Professionnel
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Document imprimable avec chiffre d&apos;affaires, bénéfice net, portefeuille clients et relevé comptable.
            </p>
          </div>

          <button
            onClick={() => {
              exportBusinessToPDF(snapshot);
              showToast("Rapport PDF généré avec succès.");
            }}
            className="crimson-glow mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E50914] py-2.5 text-xs font-semibold text-white transition hover:bg-[#c80711]"
          >
            <Download className="h-4 w-4" />
            Télécharger Rapport PDF
          </button>
        </div>

        {/* Backup & Restore JSON */}
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Database className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-bold text-white">
              Sauvegarde &amp; Restauration
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Archivez l&apos;intégralité de votre base PostgreSQL en fichier JSON ou restaurez un état précédent.
            </p>
          </div>

          <div className="mt-5 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleDownloadBackup}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                Sauvegarder
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={restoring}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {restoring ? "Restauration..." : "Restaurer"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              disabled={resetting}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/10 py-2.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {resetting ? "Remise à zéro..." : "Repartir à zéro (Vider la démo)"}
            </button>
          </div>
        </div>
      </div>

      {/* Warning note */}
      <div className="flex items-center gap-3 rounded-2xl border border-white/8 bg-[#0e1017] px-4 py-3 text-xs text-zinc-400">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
        <span>
          Toutes vos opérations sont automatiquement persistées dans la base de données PostgreSQL. Effectuez une sauvegarde JSON périodique par précaution.
        </span>
      </div>

      {/* Complete Operation History */}
      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-white/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4.5 w-4.5 text-[#E50914]" />
            <h2 className="text-base font-bold text-white">
              Historique complet des opérations
            </h2>
          </div>

          <select
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-1.5 text-xs text-white outline-none"
          >
            <option value="all">Toutes les opérations</option>
            <option value="client">Clients</option>
            <option value="subscription">Abonnements &amp; Renouvellements</option>
            <option value="payment">Recettes / Paiements</option>
            <option value="expense">Dépenses</option>
            <option value="system">Système &amp; Sauvegardes</option>
            <option value="auth">Sécurité &amp; Connexions</option>
          </select>
        </div>

        <div className="divide-y divide-white/6">
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">
              Aucune opération enregistrée dans cette catégorie.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 px-5 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase text-zinc-300">
                    {log.actionType}
                  </span>
                  <span className="text-zinc-200">{log.summary}</span>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {formatDateTimeFr(log.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
