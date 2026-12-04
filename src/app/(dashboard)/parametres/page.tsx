"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Settings,
  MessageCircle,
  Tag,
  Save,
  Database,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import type { AppSettings } from "@/db/schema";
import { authFetch } from "@/lib/client-auth";
import { formatFCFA } from "@/lib/format";
import { FcfaInput } from "@/components/FcfaInput";

function SettingsForm({
  settings,
  onSaved,
  showToast,
}: {
  settings: AppSettings;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [price1Month, setPrice1Month] = useState(settings.price1Month);
  const [price2Months, setPrice2Months] = useState(settings.price2Months);
  const [price3Months, setPrice3Months] = useState(settings.price3Months);
  const [price4Months, setPrice4Months] = useState(settings.price4Months);
  const [price5Months, setPrice5Months] = useState(settings.price5Months);
  const [price6Months, setPrice6Months] = useState(
    settings.price6Months ?? 15000
  );
  const [price12Months, setPrice12Months] = useState(
    settings.price12Months ?? 28000
  );
  const [tplExpiring, setTplExpiring] = useState(
    settings.whatsappTemplateExpiring
  );
  const [tplExpired, setTplExpired] = useState(
    settings.whatsappTemplateExpired
  );
  const [tplUnpaid, setTplUnpaid] = useState(settings.whatsappTemplateUnpaid);
  const [savingSettings, setSavingSettings] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await authFetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          ownerName,
          price1Month,
          price2Months,
          price3Months,
          price4Months,
          price5Months,
          price6Months,
          price12Months,
          whatsappTemplateExpiring: tplExpiring,
          whatsappTemplateExpired: tplExpired,
          whatsappTemplateUnpaid: tplUnpaid,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur sauvegarde");
      showToast("Paramètres et tarifs FCFA enregistrés.");
      await onSaved();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur de sauvegarde.",
        "error"
      );
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveSettings}
      className="glass-panel space-y-6 rounded-2xl p-6 xl:col-span-8"
    >
      <div className="flex items-center gap-2 border-b border-white/10 pb-3">
        <Tag className="h-4.5 w-4.5 text-[#E50914]" />
        <h2 className="text-base font-bold text-white">
          Grille tarifaire par défaut (FCFA)
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Nom de l&apos;activité
          </label>
          <input
            type="text"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E50914]"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Responsable
          </label>
          <input
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#E50914]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: "1 mois", val: price1Month, set: setPrice1Month },
          { label: "2 mois", val: price2Months, set: setPrice2Months },
          { label: "3 mois", val: price3Months, set: setPrice3Months },
          { label: "4 mois", val: price4Months, set: setPrice4Months },
          { label: "5 mois", val: price5Months, set: setPrice5Months },
          { label: "6 mois", val: price6Months, set: setPrice6Months },
          { label: "12 mois (1 an)", val: price12Months, set: setPrice12Months },
        ].map((item) => (
          <div key={item.label}>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              {item.label}
            </label>
            <FcfaInput
              value={item.val}
              onChange={(val) => item.set(val)}
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#E50914]"
            />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 border-b border-white/10 pt-2 pb-3">
        <MessageCircle className="h-4.5 w-4.5 text-emerald-400" />
        <h2 className="text-base font-bold text-white">
          Modèles de messages WhatsApp
        </h2>
      </div>

      <p className="text-[11px] text-zinc-400">
        Variables disponibles :{" "}
        <code className="rounded bg-white/10 px-1 py-0.5 text-zinc-200">
          {"{nom}"}
        </code>{" "}
        <code className="rounded bg-white/10 px-1 py-0.5 text-zinc-200">
          {"{jours}"}
        </code>{" "}
        <code className="rounded bg-white/10 px-1 py-0.5 text-zinc-200">
          {"{date_fin}"}
        </code>{" "}
        <code className="rounded bg-white/10 px-1 py-0.5 text-zinc-200">
          {"{reste}"}
        </code>
      </p>

      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Rappel expiration proche (7j / 3j / 24h)
          </label>
          <textarea
            rows={2}
            value={tplExpiring}
            onChange={(e) => setTplExpiring(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Relance abonnement expiré
          </label>
          <textarea
            rows={2}
            value={tplExpired}
            onChange={(e) => setTplExpired(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
            Rappel paiement en attente
          </label>
          <textarea
            rows={2}
            value={tplUnpaid}
            onChange={(e) => setTplUnpaid(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={savingSettings}
          className="crimson-glow flex items-center gap-2 rounded-xl bg-[#E50914] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c80711] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {savingSettings
            ? "Enregistrement..."
            : "Enregistrer les paramètres"}
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { snapshot, refresh, showToast } = useBusiness();
  const [resetting, setResetting] = useState(false);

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white">
          <Settings className="h-6 w-6 text-[#E50914]" />
          Paramètres de l&apos;activité
        </h1>
        <p className="mt-0.5 text-xs text-zinc-400">
          Configurez vos tarifs FCFA par durée (1 à 5 mois) et vos modèles de messages WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <SettingsForm
          key={`${snapshot.settings.id}-${String(snapshot.settings.updatedAt)}`}
          settings={snapshot.settings}
          onSaved={refresh}
          showToast={showToast}
        />

        <div className="glass-panel flex flex-col justify-between space-y-5 rounded-2xl p-6 xl:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <Database className="h-4.5 w-4.5 text-emerald-400" />
              <h2 className="text-base font-bold text-white">
                État de la base de données
              </h2>
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/8 p-3.5 text-xs text-emerald-200">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                Accès direct activé • PostgreSQL connecté
              </div>
              <p className="mt-1 text-[11px] text-zinc-300">
                Toutes vos données clients, paiements et dépenses sont sauvegardées en temps réel.
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl border border-white/8 bg-[#0a0c10] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">Clients enregistrés</span>
                <span className="font-mono font-bold text-white">
                  {snapshot.kpis.totalClients}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Recettes enregistrées</span>
                <span className="font-mono font-bold text-emerald-400">
                  {formatFCFA(snapshot.kpis.totalRevenueFcfa)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Dépenses enregistrées</span>
                <span className="font-mono font-bold text-red-400">
                  {formatFCFA(snapshot.kpis.totalExpensesFcfa)}
                </span>
              </div>
              <div className="flex justify-between border-t border-white/8 pt-2">
                <span className="text-zinc-400">Bénéfice net</span>
                <span className="font-mono font-bold text-amber-300">
                  {formatFCFA(snapshot.kpis.netProfitFcfa)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={resetting}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>
                {resetting
                  ? "Remise à zéro..."
                  : "Repartir à zéro (Vider les données)"}
              </span>
            </button>

            <Link
              href="/rapports"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
              <span>Exports Excel / PDF &amp; Sauvegarde</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
