"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Clock,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  History,
  Search,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import {
  StatusBadge,
  WhatsAppActionButton,
  PaymentStatusBadge,
} from "@/components/StatusBadge";
import { formatDateFr } from "@/lib/dates";
import { formatFCFA, formatPhoneDisplay } from "@/lib/format";

type SegmentKey =
  | "all"
  | "active"
  | "expiring_7d"
  | "expiring_3d"
  | "expiring_24h"
  | "expired"
  | "renewals_history";

function SubscriptionsContent() {
  const searchParams = useSearchParams();
  const {
    snapshot,
    globalSearch,
    setGlobalSearch,
    openRenewModal,
    openClientDrawer,
  } = useBusiness();

  const urlFilter = searchParams.get("filter");
  const defaultSegment: SegmentKey =
    urlFilter === "active"
      ? "active"
      : urlFilter === "expiring"
        ? "expiring_7d"
        : urlFilter === "expired"
          ? "expired"
          : "all";

  const [selectedSegment, setSelectedSegment] = useState<SegmentKey | null>(
    null
  );
  const segment = selectedSegment ?? defaultSegment;
  const setSegment = (key: SegmentKey) => setSelectedSegment(key);

  const renewalsHistory = useMemo(() => {
    if (!snapshot) return [];
    const list = snapshot.clients.flatMap((c) =>
      c.subscriptionHistory.filter((h) => h.kind === "renewal")
    );
    return list.sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [snapshot]);

  const filteredSubs = useMemo(() => {
    if (!snapshot) return [];
    const q = globalSearch.trim().toLowerCase();

    return snapshot.currentSubscriptions.filter((sub) => {
      if (q) {
        const match =
          sub.clientName.toLowerCase().includes(q) ||
          sub.clientWhatsapp.toLowerCase().includes(q) ||
          sub.planLabel.toLowerCase().includes(q);
        if (!match) return false;
      }

      if (segment === "active") return sub.statusInfo.color === "green";
      if (segment === "expiring_24h")
        return sub.statusInfo.status === "expiring_24h";
      if (segment === "expiring_3d")
        return (
          sub.statusInfo.status === "expiring_3d" ||
          sub.statusInfo.status === "expiring_24h"
        );
      if (segment === "expiring_7d")
        return sub.statusInfo.category === "expiring";
      if (segment === "expired") return sub.statusInfo.category === "expired";

      return true;
    });
  }, [snapshot, globalSearch, segment]);

  if (!snapshot) return null;

  const { kpis } = snapshot;
  const clientById = new Map(snapshot.clients.map((c) => [c.id, c]));

  const tabs: Array<{
    key: SegmentKey;
    label: string;
    count: number;
    tone: string;
  }> = [
    {
      key: "all",
      label: "Tous",
      count: snapshot.currentSubscriptions.length,
      tone: "text-white",
    },
    {
      key: "active",
      label: "Actifs (Vert)",
      count: kpis.activeGreenCount,
      tone: "text-emerald-400",
    },
    {
      key: "expiring_7d",
      label: "Expire ≤ 7j",
      count: kpis.expiringSoonCount,
      tone: "text-amber-300",
    },
    {
      key: "expiring_3d",
      label: "Expire ≤ 3j",
      count: kpis.expiring3dCount + kpis.expiring24hCount,
      tone: "text-amber-400",
    },
    {
      key: "expiring_24h",
      label: "Urgent 24h",
      count: kpis.expiring24hCount,
      tone: "text-orange-400",
    },
    {
      key: "expired",
      label: "Expirés (Rouge)",
      count: kpis.expiredCount,
      tone: "text-red-400",
    },
    {
      key: "renewals_history",
      label: "Historique renouvellements",
      count: renewalsHistory.length,
      tone: "text-sky-300",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Suivi automatique des abonnements
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Calcul automatique de fin de cycle (1 à 5 mois), compte à rebours en jours et renouvellement 1-clic.
          </p>
        </div>
      </div>

      {/* Color Legend Banner */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          <div>
            <div className="text-xs font-bold text-emerald-300">
              Vert : Abonnement actif
            </div>
            <div className="text-[11px] text-zinc-400">
              Plus de 7 jours restants avant échéance
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-amber-300" />
          <div>
            <div className="text-xs font-bold text-amber-200">
              Orange : Expiration proche
            </div>
            <div className="text-[11px] text-zinc-400">
              Alerte automatique à 7 jours, 3 jours et 24h
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3">
          <XCircle className="h-5 w-5 text-red-400" />
          <div>
            <div className="text-xs font-bold text-red-300">
              Rouge : Abonnement expiré
            </div>
            <div className="text-[11px] text-zinc-400">
              Date de fin dépassée — relancer ou renouveler
            </div>
          </div>
        </div>
      </div>

      {/* Segmentation Tabs + Search */}
      <div className="glass-panel space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSegment(tab.key)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                segment === tab.key
                  ? "border-[#E50914] bg-[#E50914]/15 text-white"
                  : "border-white/10 bg-[#0a0c10] text-zinc-400 hover:border-white/20 hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] ${tab.tone}`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {segment !== "renewals_history" && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Rechercher un abonnement par nom client ou WhatsApp..."
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] py-2 pr-4 pl-10 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#E50914]"
            />
          </div>
        )}
      </div>

      {/* View: Renewal History OR Active Subscriptions List */}
      {segment === "renewals_history" ? (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="border-b border-white/8 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <History className="h-4 w-4 text-sky-400" />
              Historique complet des renouvellements
            </h2>
          </div>

          {renewalsHistory.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              Aucun renouvellement enregistré pour le moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/8 bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="px-5 py-3">Client</th>
                    <th className="px-4 py-3">Durée</th>
                    <th className="px-4 py-3">Période renouvelée</th>
                    <th className="px-4 py-3">Montant</th>
                    <th className="px-4 py-3">Statut paiement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {renewalsHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">
                          {item.clientName}
                        </div>
                        <div className="font-mono text-xs text-zinc-400">
                          {formatPhoneDisplay(item.clientWhatsapp)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-zinc-200">
                        {item.durationMonths} mois
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-zinc-300">
                        {formatDateFr(item.startDate)} → {formatDateFr(item.endDate)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-white">
                        {formatFCFA(item.priceFcfa)}
                      </td>
                      <td className="px-4 py-3.5">
                        <PaymentStatusBadge
                          status={item.paymentStatus}
                          remainingFcfa={item.remainingToPayFcfa}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredSubs.length === 0 ? (
            <div className="glass-panel col-span-full rounded-2xl p-10 text-center text-sm text-zinc-500">
              Aucun abonnement dans cette catégorie.
            </div>
          ) : (
            filteredSubs.map((sub) => {
              const clientObj = clientById.get(sub.clientId);
              const borderHighlight =
                sub.statusInfo.color === "red"
                  ? "border-red-500/35"
                  : sub.statusInfo.color === "orange"
                    ? "border-amber-500/35"
                    : "border-white/10";

              return (
                <div
                  key={sub.id}
                  className={`glass-panel flex flex-col justify-between rounded-2xl border p-5 transition hover:border-white/20 ${borderHighlight}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => clientObj && openClientDrawer(clientObj)}
                        className="text-left"
                      >
                        <h3 className="text-base font-bold text-white hover:text-[#E50914]">
                          {sub.clientName}
                        </h3>
                        <p className="font-mono text-xs text-zinc-400">
                          {formatPhoneDisplay(sub.clientWhatsapp)}
                        </p>
                      </button>
                      <StatusBadge statusInfo={sub.statusInfo} showDetail />
                    </div>

                    <div className="mt-4 space-y-2 rounded-xl bg-[#0a0c11] p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400">Durée souscrite</span>
                        <span className="font-semibold text-white">
                          {sub.durationMonths} mois • {formatFCFA(sub.priceFcfa)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400">Date de début</span>
                        <span className="font-mono text-zinc-200">
                          {formatDateFr(sub.startDate)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-400">Date de fin</span>
                        <span className="font-mono font-bold text-white">
                          {formatDateFr(sub.endDate)}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3.5">
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1 text-zinc-400">
                          <Clock className="h-3 w-3" />
                          {sub.statusInfo.daysRemaining >= 0
                            ? `${sub.statusInfo.daysRemaining} jour(s) restant(s)`
                            : `Expiré depuis ${Math.abs(
                                sub.statusInfo.daysRemaining
                              )} jour(s)`}
                        </span>
                        <span className="font-mono text-zinc-400">
                          {sub.progressPercent}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full transition-all ${
                            sub.statusInfo.color === "green"
                              ? "bg-emerald-500"
                              : sub.statusInfo.color === "orange"
                                ? "bg-amber-500"
                                : "bg-red-500"
                          }`}
                          style={{ width: `${sub.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex items-center gap-2 border-t border-white/8 pt-4">
                    <button
                      onClick={() => openRenewModal(sub)}
                      className="crimson-glow flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E50914] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#c80711]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Renouveler 1-clic
                    </button>
                    <WhatsAppActionButton
                      subscription={sub}
                      settings={snapshot.settings}
                      label="WhatsApp"
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function SubscriptionsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-white/8 bg-[#0e1017]" />
      }
    >
      <SubscriptionsContent />
    </Suspense>
  );
}
