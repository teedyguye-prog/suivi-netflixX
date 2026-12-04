"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Users,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  CalendarDays,
  RefreshCw,
  ArrowUpRight,
  Activity,
  Download,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import {
  RevenueProfitAreaChart,
  MonthlyProfitBarChart,
} from "@/components/DashboardCharts";
import { StatusBadge, WhatsAppActionButton } from "@/components/StatusBadge";
import { formatDateFr, formatDateTimeFr } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";
import { exportBusinessToExcel, exportBusinessToPDF } from "@/lib/exports";

function GithubProjectDownload() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch("/netflix-business-manager-github.zip", {
      method: "HEAD",
      cache: "no-store",
    })
      .then((res) => {
        if (mounted && res.ok) setAvailable(true);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  if (!available) return null;

  return (
    <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#E50914]/40 bg-[#E50914]/10 px-5 py-4 sm:flex-row sm:items-center">
      <div>
        <p className="text-sm font-bold text-white">
          Ton dossier prêt à mettre sur GitHub est disponible
        </p>
        <p className="mt-1 text-xs text-zinc-300">
          Télécharge le ZIP, décompresse-le et envoie ses fichiers sur GitHub. Neon reçoit uniquement la chaîne de connexion, pas le dossier.
        </p>
      </div>
      <a
        href="/netflix-business-manager-github.zip"
        download="netflix-business-manager-github.zip"
        className="crimson-glow inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#E50914] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#c80711]"
      >
        <Download className="h-4 w-4" />
        Télécharger le dossier GitHub (.zip)
      </a>
    </div>
  );
}

export default function DashboardPage() {
  const {
    snapshot,
    openRenewModal,
    openPaymentModal,
    openClientDrawer,
    showToast,
  } = useBusiness();
  const [chartMode, setChartMode] = useState<"6months" | "14days">("6months");
  const [chartType, setChartType] = useState<"area" | "bar">("area");

  if (!snapshot) return null;

  const { kpis, alerts, clients, recentLogs, settings } = snapshot;

  const urgentSubscriptions = [
    ...alerts.expiring24h,
    ...alerts.expiring3d,
    ...alerts.expiring7d,
    ...alerts.expired,
  ].slice(0, 6);

  const clientById = new Map(clients.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Export Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Tableau de bord
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Vue d&apos;ensemble en temps réel • Sénégal ({formatDateFr(snapshot.today)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              exportBusinessToExcel(snapshot);
              showToast("Export Excel (.xlsx) téléchargé.");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0e1017] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" />
            Export Excel
          </button>
          <button
            onClick={() => {
              exportBusinessToPDF(snapshot);
              showToast("Rapport PDF téléchargé.");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0e1017] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5 text-[#E50914]" />
            Export PDF
          </button>
        </div>
      </div>

      <GithubProjectDownload />

      {/* Primary Financial KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* CA Total */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">
              Chiffre d&apos;affaires total
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-white tabular-nums">
            {formatFCFA(kpis.totalRevenueFcfa)}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Recettes encaissées</span>
            {kpis.unpaidReceivablesFcfa > 0 && (
              <span className="font-mono text-amber-300">
                +{formatFCFA(kpis.unpaidReceivablesFcfa)} en attente
              </span>
            )}
          </div>
        </div>

        {/* Dépenses Totales */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">
              Dépenses totales
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E50914]/15 text-[#E50914]">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl font-bold tracking-tight text-white tabular-nums">
            {formatFCFA(kpis.totalExpensesFcfa)}
          </div>
          <div className="mt-2 text-[11px] text-zinc-400">
            Coûts comptes Netflix &amp; charges réelles
          </div>
        </div>

        {/* Bénéfice Net */}
        <div className="glass-panel relative overflow-hidden rounded-2xl p-5">
          <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-amber-500/10 blur-2xl" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">
              Bénéfice net réel
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div
            className={`mt-3 font-mono text-2xl font-bold tracking-tight tabular-nums ${
              kpis.netProfitFcfa >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {formatFCFA(kpis.netProfitFcfa)}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="text-zinc-400">Marge bénéficiaire</span>
            <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono font-semibold text-emerald-300">
              {kpis.profitMarginPercent} %
            </span>
          </div>
        </div>

        {/* Clients & Abonnements */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400">
              Portefeuille clients
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {kpis.totalClients}
            </span>
            <span className="text-xs text-zinc-400">clients enregistrés</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px]">
            <span className="text-emerald-400">
              {kpis.runningSubscriptionsCount} en cours
            </span>
            <span className="text-zinc-600">•</span>
            <span className="text-red-400">{kpis.expiredCount} expirés</span>
          </div>
        </div>
      </section>

      {/* Cash Collected + Subscription Status Strip */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Encaissements Aujourd'hui / Semaine / Mois */}
        <div className="glass-panel rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white">
                Argent encaissé par période
              </h2>
            </div>
            <Link
              href="/finances"
              className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
            >
              Comptabilité
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/8 bg-[#0a0c11] p-3.5">
              <div className="text-[11px] font-medium text-zinc-400">
                Aujourd&apos;hui
              </div>
              <div className="mt-1.5 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {formatFCFA(kpis.collectedTodayFcfa)}
              </div>
            </div>

            <div className="rounded-xl border border-white/8 bg-[#0a0c11] p-3.5">
              <div className="text-[11px] font-medium text-zinc-400">
                Cette semaine
              </div>
              <div className="mt-1.5 font-mono text-lg font-bold text-white tabular-nums">
                {formatFCFA(kpis.collectedWeekFcfa)}
              </div>
            </div>

            <div className="rounded-xl border border-white/8 bg-[#0a0c11] p-3.5">
              <div className="text-[11px] font-medium text-zinc-400">
                Ce mois-ci
              </div>
              <div className="mt-1.5 font-mono text-lg font-bold text-white tabular-nums">
                {formatFCFA(kpis.collectedMonthFcfa)}
              </div>
            </div>
          </div>
        </div>

        {/* Suivi Statuts Abonnements */}
        <div className="glass-panel rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              État des abonnements
            </h2>
            <Link
              href="/abonnements"
              className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
            >
              Suivi complet
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Link
              href="/abonnements?filter=active"
              className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 transition hover:border-emerald-500/45"
            >
              <div className="flex items-center justify-between text-emerald-400">
                <span className="text-[11px] font-semibold">Actifs</span>
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
                {kpis.runningSubscriptionsCount}
              </div>
              <div className="mt-0.5 text-[10px] text-emerald-300/80">
                {kpis.activeGreenCount} verts (&gt;7j)
              </div>
            </Link>

            <Link
              href="/abonnements?filter=expiring"
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 transition hover:border-amber-500/50"
            >
              <div className="flex items-center justify-between text-amber-300">
                <span className="text-[11px] font-semibold">Expire bientôt</span>
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
                {kpis.expiringSoonCount}
              </div>
              <div className="mt-0.5 text-[10px] text-amber-200/80">
                {kpis.expiring24hCount} en ≤ 24h
              </div>
            </Link>

            <Link
              href="/abonnements?filter=expired"
              className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 transition hover:border-red-500/50"
            >
              <div className="flex items-center justify-between text-red-400">
                <span className="text-[11px] font-semibold">Expirés</span>
                <XCircle className="h-4 w-4" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
                {kpis.expiredCount}
              </div>
              <div className="mt-0.5 text-[10px] text-red-300/80">
                À relancer / renouveler
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Financial Charts */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Revenus, Dépenses &amp; Bénéfices
            </h2>
            <p className="text-xs text-zinc-400">
              Visualisation en FCFA basée uniquement sur les encaissements et coûts réels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-white/10 bg-[#0a0c11] p-1 text-xs">
              <button
                onClick={() => setChartMode("6months")}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  chartMode === "6months"
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                6 derniers mois
              </button>
              <button
                onClick={() => setChartMode("14days")}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  chartMode === "14days"
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                14 derniers jours
              </button>
            </div>

            <div className="flex rounded-xl border border-white/10 bg-[#0a0c11] p-1 text-xs">
              <button
                onClick={() => setChartType("area")}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  chartType === "area"
                    ? "bg-[#E50914] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Courbes
              </button>
              <button
                onClick={() => setChartType("bar")}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  chartType === "bar"
                    ? "bg-[#E50914] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Barres
              </button>
            </div>
          </div>
        </div>

        {chartType === "area" ? (
          <RevenueProfitAreaChart
            data={
              chartMode === "6months"
                ? snapshot.monthlySeries
                : snapshot.dailySeries
            }
          />
        ) : (
          <MonthlyProfitBarChart
            data={
              chartMode === "6months"
                ? snapshot.monthlySeries
                : snapshot.dailySeries
            }
          />
        )}
      </section>

      {/* Bottom Split: Urgent Subscriptions & Recent Activity */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Urgent Expirations & Unpaid */}
        <div className="glass-panel rounded-2xl p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                Actions prioritaires &amp; Rappels WhatsApp
              </h2>
              <p className="text-xs text-zinc-400">
                Abonnements expirés ou arrivant à échéance (24h, 3j, 7j).
              </p>
            </div>
            <Link
              href="/alertes"
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/5"
            >
              Tout voir ({alerts.totalCount})
            </Link>
          </div>

          {urgentSubscriptions.length === 0 && alerts.unpaid.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center text-xs text-emerald-300">
              Tous les abonnements sont à jour ! Aucune expiration urgente.
            </div>
          ) : (
            <div className="space-y-2.5">
              {urgentSubscriptions.map((sub) => {
                const clientObj = clientById.get(sub.clientId);
                return (
                  <div
                    key={sub.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/8 bg-[#0b0d13] p-3.5 transition hover:border-white/15 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div
                      onClick={() => clientObj && openClientDrawer(clientObj)}
                      className="min-w-0 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white hover:underline">
                          {sub.clientName}
                        </span>
                        <StatusBadge statusInfo={sub.statusInfo} showDetail />
                      </div>
                      <div className="mt-1 text-xs text-zinc-400">
                        {sub.durationMonths} mois • Fin le{" "}
                        <span className="font-mono text-zinc-300">
                          {formatDateFr(sub.endDate)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <WhatsAppActionButton
                        subscription={sub}
                        settings={settings}
                        compact
                      />
                      <button
                        onClick={() => openRenewModal(sub)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#E50914] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c80711]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Renouveler
                      </button>
                    </div>
                  </div>
                );
              })}

              {alerts.unpaid.slice(0, 2).map((sub) => (
                <div
                  key={`unpaid-${sub.id}`}
                  className="flex flex-col gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">
                        {sub.clientName}
                      </span>
                      <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        Reste dû : {formatFCFA(sub.remainingToPayFcfa)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      Paiement non encore enregistré intégralement
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <WhatsAppActionButton
                      subscription={sub}
                      settings={settings}
                      mode="unpaid"
                      compact
                    />
                    <button
                      onClick={() => openPaymentModal({ subscription: sub })}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Encaisser
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Logs */}
        <div className="glass-panel rounded-2xl p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#E50914]" />
              <h2 className="text-base font-bold text-white">
                Activité récente
              </h2>
            </div>
            <Link
              href="/rapports"
              className="text-xs font-medium text-zinc-400 hover:text-white"
            >
              Historique complet
            </Link>
          </div>

          <div className="space-y-2.5">
            {recentLogs.slice(0, 7).map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-3 rounded-xl border border-white/6 bg-[#0b0d13] px-3.5 py-2.5 text-xs"
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    log.entityType === "payment"
                      ? "bg-emerald-400"
                      : log.entityType === "expense"
                        ? "bg-[#E50914]"
                        : log.entityType === "subscription"
                          ? "bg-amber-400"
                          : "bg-sky-400"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-zinc-200">{log.summary}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">
                    {formatDateTimeFr(log.createdAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
