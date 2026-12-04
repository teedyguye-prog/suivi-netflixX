"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bell,
  Clock,
  AlertTriangle,
  XCircle,
  Wallet,
  RefreshCw,
  Copy,
  Check,
  Tv,
  ArrowRight,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import { StatusBadge, WhatsAppActionButton } from "@/components/StatusBadge";
import { formatDateFr } from "@/lib/dates";
import {
  fillWhatsAppTemplate,
  formatFCFA,
  formatPhoneDisplay,
} from "@/lib/format";
import type { EnrichedSubscription } from "@/lib/analytics";

export default function AlertsPage() {
  const {
    snapshot,
    openRenewModal,
    openPaymentModal,
    openClientDrawer,
    showToast,
  } = useBusiness();

  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!snapshot) return null;

  const { alerts, settings, clients } = snapshot;
  const clientById = new Map(clients.map((c) => [c.id, c]));

  const copyReminder = async (
    sub: EnrichedSubscription,
    mode: "expiring" | "expired" | "unpaid"
  ) => {
    const template =
      mode === "unpaid"
        ? settings.whatsappTemplateUnpaid
        : mode === "expired"
          ? settings.whatsappTemplateExpired
          : settings.whatsappTemplateExpiring;

    const text = fillWhatsAppTemplate(template, {
      nom: sub.clientName,
      dateFin: sub.endDate,
      dateDebut: sub.startDate,
      jours: sub.statusInfo.daysRemaining,
      montant: sub.priceFcfa,
      reste: sub.remainingToPayFcfa,
    });

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(`${mode}-${sub.id}`);
      showToast("Message WhatsApp copié dans le presse-papiers.");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast("Impossible de copier le message.", "error");
    }
  };

  const renderSection = (
    title: string,
    subtitle: string,
    items: EnrichedSubscription[],
    icon: React.ReactNode,
    toneClass: string,
    mode: "expiring" | "expired" | "unpaid"
  ) => (
    <section className={`glass-panel rounded-2xl border p-5 ${toneClass}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {icon}
          <div>
            <h2 className="text-base font-bold text-white">{title}</h2>
            <p className="text-xs text-zinc-400">{subtitle}</p>
          </div>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-white/5 bg-[#0a0c11]/70 px-4 py-5 text-center text-xs text-zinc-500">
          Aucune alerte dans cette catégorie.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {items.map((sub) => {
            const clientObj = clientById.get(sub.clientId);
            const isCopied = copiedId === `${mode}-${sub.id}`;

            return (
              <div
                key={`${mode}-${sub.id}`}
                className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0d13] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    onClick={() => clientObj && openClientDrawer(clientObj)}
                    className="text-left"
                  >
                    <div className="font-bold text-white hover:text-[#E50914]">
                      {sub.clientName}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-zinc-400">
                      {formatPhoneDisplay(sub.clientWhatsapp)}
                    </div>
                  </button>

                  {mode === "unpaid" ? (
                    <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                      Dû : {formatFCFA(sub.remainingToPayFcfa)}
                    </span>
                  ) : (
                    <StatusBadge statusInfo={sub.statusInfo} showDetail />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                  <span>
                    Formule {sub.durationMonths} mois • Fin :{" "}
                    <strong className="font-mono text-zinc-200">
                      {formatDateFr(sub.endDate)}
                    </strong>
                  </span>
                  {mode === "unpaid" && (
                    <span className="font-mono text-zinc-300">
                      Payé {formatFCFA(sub.paidAmountFcfa)} /{" "}
                      {formatFCFA(sub.priceFcfa)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-white/8 pt-3">
                  <WhatsAppActionButton
                    subscription={sub}
                    settings={settings}
                    mode={mode}
                    label="Rappel WhatsApp"
                  />

                  <button
                    onClick={() => copyReminder(sub, mode)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-white/5"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>

                  {mode === "unpaid" ? (
                    <button
                      onClick={() => openPaymentModal({ subscription: sub })}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Enregistrer paiement
                    </button>
                  ) : (
                    <button
                      onClick={() => openRenewModal(sub)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg bg-[#E50914] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c80711]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Renouveler
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white">
            <Bell className="h-6 w-6 text-[#E50914]" />
            Alertes &amp; Notifications WhatsApp
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Relancez vos clients en 1 clic sur WhatsApp avant ou après expiration, et suivez les paiements non enregistrés.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {alerts.masterAccounts.length > 0 && (
          <section className="glass-panel rounded-2xl border border-[#E50914]/45 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Tv className="h-5 w-5 text-[#E50914]" />
                <div>
                  <h2 className="text-base font-bold text-white">
                    Comptes maîtres Netflix à recharger / renouveler
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Rechargez la carte avant coupure pour éviter de bloquer les profils clients associés.
                  </p>
                </div>
              </div>
              <Link
                href="/comptes"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E50914] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c80711]"
              >
                <span>Gérer les comptes</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {alerts.masterAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0d13] p-4"
                >
                  <div>
                    <div className="font-bold text-white">{acc.accountName}</div>
                    <div className="mt-0.5 font-mono text-xs text-zinc-400">
                      {acc.email} • {acc.occupiedCount}/{acc.maxProfiles} profils occupés
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Échéance Netflix :{" "}
                      <strong className="font-mono text-zinc-200">
                        {formatDateFr(acc.renewalDate)}
                      </strong>
                    </div>
                  </div>
                  <StatusBadge statusInfo={acc.statusInfo} showDetail />
                </div>
              ))}
            </div>
          </section>
        )}

        {renderSection(
          "Expiration critique (dans les 24 heures)",
          "Abonnements arrivant à terme aujourd'hui ou demain.",
          alerts.expiring24h,
          <Clock className="h-5 w-5 text-orange-400" />,
          "border-orange-500/35",
          "expiring"
        )}

        {renderSection(
          "Expirent dans 3 jours",
          "Clients à prévenir rapidement pour anticiper le renouvellement.",
          alerts.expiring3d,
          <AlertTriangle className="h-5 w-5 text-amber-300" />,
          "border-amber-500/30",
          "expiring"
        )}

        {renderSection(
          "Expirent dans 7 jours",
          "Rappels préventifs de fin de période.",
          alerts.expiring7d,
          <AlertTriangle className="h-5 w-5 text-amber-200" />,
          "border-amber-500/20",
          "expiring"
        )}

        {renderSection(
          "Abonnements expirés (Clients à renouveler)",
          "Accès arrivés à échéance — envoyez un rappel ou renouvelez immédiatement.",
          alerts.expired,
          <XCircle className="h-5 w-5 text-red-400" />,
          "border-red-500/35",
          "expired"
        )}

        {renderSection(
          "Paiements non enregistrés / En attente",
          "Abonnements avec un solde impayé ou un règlement partiel.",
          alerts.unpaid,
          <Wallet className="h-5 w-5 text-emerald-400" />,
          "border-emerald-500/25",
          "unpaid"
        )}
      </div>
    </div>
  );
}
