"use client";

import React, { useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Edit3,
  Trash2,
  X,
  PieChart,
  Receipt,
  Percent,
} from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import {
  RevenueProfitAreaChart,
} from "@/components/DashboardCharts";
import { formatDateFr, getTodayDakar } from "@/lib/dates";
import {
  EXPENSE_CATEGORIES,
  formatFCFA,
  getExpenseCategoryMeta,
} from "@/lib/format";
import { authFetch } from "@/lib/client-auth";
import { FcfaInput } from "@/components/FcfaInput";
import { WhatsAppReceiptButton } from "@/components/StatusBadge";

type FinanceTab = "profits" | "recettes" | "depenses";

export default function FinancesPage() {
  const { snapshot, openPaymentModal, refresh, showToast } = useBusiness();
  const [activeTab, setActiveTab] = useState<FinanceTab>("profits");

  // Expense modal state
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [expCategory, setExpCategory] = useState("netflix_account");
  const [expDescription, setExpDescription] = useState("");
  const [expAmount, setExpAmount] = useState(7500);
  const [expDate, setExpDate] = useState(getTodayDakar());
  const [expNotes, setExpNotes] = useState("");
  const [expSubmitting, setExpSubmitting] = useState(false);

  const revenueByClient = useMemo(() => {
    if (!snapshot) return [];
    return [...snapshot.clients]
      .sort((a, b) => b.totalPaidFcfa - a.totalPaidFcfa)
      .map((c) => ({
        id: c.id,
        name: c.name,
        totalPaidFcfa: c.totalPaidFcfa,
        subscriptionsCount: c.totalSubscriptionsCount,
        remainingFcfa: c.currentSubscription?.remainingToPayFcfa ?? 0,
      }));
  }, [snapshot]);

  if (!snapshot) return null;

  const { kpis, payments, expenses, expenseByCategory } = snapshot;

  const openNewExpense = () => {
    setEditingExpenseId(null);
    setExpCategory("netflix_account");
    setExpDescription("");
    setExpAmount(7500);
    setExpDate(snapshot.today);
    setExpNotes("");
    setExpenseModalOpen(true);
  };

  const openEditExpense = (e: (typeof expenses)[number]) => {
    setEditingExpenseId(e.id);
    setExpCategory(e.category);
    setExpDescription(e.description);
    setExpAmount(e.amountFcfa);
    setExpDate(e.expenseDate);
    setExpNotes(e.notes);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!expDescription.trim() || expAmount <= 0) {
      showToast("Veuillez saisir une description et un montant valide.", "error");
      return;
    }
    setExpSubmitting(true);
    try {
      const url = editingExpenseId
        ? `/api/expenses/${editingExpenseId}`
        : "/api/expenses";
      const method = editingExpenseId ? "PATCH" : "POST";

      const res = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: expCategory,
          description: expDescription.trim(),
          amountFcfa: expAmount,
          expenseDate: expDate,
          notes: expNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur dépense");

      showToast(
        editingExpenseId ? "Dépense modifiée." : "Dépense enregistrée."
      );
      setExpenseModalOpen(false);
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur d'enregistrement.",
        "error"
      );
    } finally {
      setExpSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id: number, desc: string) => {
    if (!window.confirm(`Supprimer la dépense "${desc}" ?`)) return;
    try {
      const res = await authFetch(`/api/expenses/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Suppression impossible");
      showToast("Dépense supprimée.");
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur suppression.",
        "error"
      );
    }
  };

  const handleDeletePayment = async (id: number, clientName: string) => {
    if (
      !window.confirm(
        `Annuler ce paiement de ${clientName} ? Le solde de l'abonnement lié sera recalculé.`
      )
    )
      return;
    try {
      const res = await authFetch(`/api/payments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Suppression impossible");
      showToast("Paiement annulé.");
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur annulation.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Comptabilité &amp; Finances (FCFA)
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Recettes encaissées, coûts réels supportés, bénéfices nets et marges.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openPaymentModal({})}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            Ajouter une recette
          </button>
          <button
            onClick={openNewExpense}
            className="crimson-glow inline-flex items-center gap-1.5 rounded-xl bg-[#E50914] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#c80711]"
          >
            <Plus className="h-4 w-4" />
            Ajouter une dépense
          </button>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>Chiffre d&apos;affaires (Recettes)</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold text-white tabular-nums">
            {formatFCFA(kpis.totalRevenueFcfa)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            {payments.length} transaction(s) encaissée(s)
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>Dépenses totales</span>
            <TrendingDown className="h-4 w-4 text-[#E50914]" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold text-white tabular-nums">
            {formatFCFA(kpis.totalExpensesFcfa)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            {expenses.length} dépense(s) enregistrée(s)
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>Bénéfice net</span>
            <Wallet className="h-4 w-4 text-amber-400" />
          </div>
          <div
            className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${
              kpis.netProfitFcfa >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {formatFCFA(kpis.netProfitFcfa)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Recettes encaissées − Coûts réels
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span>Marge bénéficiaire</span>
            <Percent className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2.5 font-mono text-2xl font-bold text-sky-300 tabular-nums">
            {kpis.profitMarginPercent} %
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            Rentabilité nette globale
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: "profits", label: "Bénéfices & Synthèse", icon: PieChart },
          { id: "recettes", label: `Recettes (${payments.length})`, icon: Receipt },
          {
            id: "depenses",
            label: `Dépenses (${expenses.length})`,
            icon: TrendingDown,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as FinanceTab)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[#E50914] text-white"
                  : "border border-white/10 bg-[#0e1017] text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROFITS & SYNTHÈSE */}
      {activeTab === "profits" && (
        <div className="space-y-6">
          {/* Daily / Monthly / Annual Profit Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Journalier */}
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Bénéfice journalier
                </span>
                <span className="rounded-md bg-white/8 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  Aujourd&apos;hui
                </span>
              </div>
              <div
                className={`font-mono text-2xl font-bold tabular-nums ${
                  kpis.dailyProfitFcfa >= 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {formatFCFA(kpis.dailyProfitFcfa)}
              </div>
              <div className="space-y-1 border-t border-white/8 pt-2.5 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Recettes du jour</span>
                  <span className="font-mono text-emerald-300">
                    +{formatFCFA(kpis.dailyRevenueFcfa)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Dépenses du jour</span>
                  <span className="font-mono text-red-400">
                    -{formatFCFA(kpis.dailyExpensesFcfa)}
                  </span>
                </div>
              </div>
            </div>

            {/* Mensuel */}
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Bénéfice mensuel
                </span>
                <span className="rounded-md bg-white/8 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  Ce mois-ci
                </span>
              </div>
              <div
                className={`font-mono text-2xl font-bold tabular-nums ${
                  kpis.monthlyProfitFcfa >= 0
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {formatFCFA(kpis.monthlyProfitFcfa)}
              </div>
              <div className="space-y-1 border-t border-white/8 pt-2.5 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Recettes du mois</span>
                  <span className="font-mono text-emerald-300">
                    +{formatFCFA(kpis.monthlyRevenueFcfa)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Dépenses du mois</span>
                  <span className="font-mono text-red-400">
                    -{formatFCFA(kpis.monthlyExpensesFcfa)}
                  </span>
                </div>
              </div>
            </div>

            {/* Annuel */}
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Bénéfice annuel
                </span>
                <span className="rounded-md bg-white/8 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  Année {snapshot.today.slice(0, 4)}
                </span>
              </div>
              <div
                className={`font-mono text-2xl font-bold tabular-nums ${
                  kpis.annualProfitFcfa >= 0
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {formatFCFA(kpis.annualProfitFcfa)}
              </div>
              <div className="space-y-1 border-t border-white/8 pt-2.5 text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Recettes annuelles</span>
                  <span className="font-mono text-emerald-300">
                    +{formatFCFA(kpis.annualRevenueFcfa)}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Dépenses annuelles</span>
                  <span className="font-mono text-red-400">
                    -{formatFCFA(kpis.annualExpensesFcfa)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Chart & Expense Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="glass-panel rounded-2xl p-5 lg:col-span-8">
              <h3 className="mb-4 text-sm font-bold text-white">
                Évolution mensuelle (Revenus vs Dépenses vs Bénéfices)
              </h3>
              <RevenueProfitAreaChart data={snapshot.monthlySeries} height={270} />
            </div>

            <div className="glass-panel rounded-2xl p-5 lg:col-span-4">
              <h3 className="mb-4 text-sm font-bold text-white">
                Répartition des dépenses
              </h3>
              {expenseByCategory.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Aucune dépense enregistrée.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {expenseByCategory.map((item) => (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">
                          {item.label}
                        </span>
                        <span className="font-mono font-bold text-white">
                          {formatFCFA(item.amountFcfa)} ({item.percent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#E50914]"
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RECETTES */}
      {activeTab === "recettes" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Transactions Ledger */}
          <div className="glass-panel overflow-hidden rounded-2xl xl:col-span-8">
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <h3 className="text-sm font-bold text-white">
                Historique des paiements reçus
              </h3>
              <span className="font-mono text-xs font-bold text-emerald-400">
                Total : {formatFCFA(kpis.totalRevenueFcfa)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/8 bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Méthode</th>
                    <th className="px-4 py-3 text-right">Montant</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {payments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-xs text-zinc-500"
                      >
                        Aucune recette enregistrée.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">
                          {formatDateFr(p.paymentDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-white">
                            {p.clientName}
                          </div>
                          {p.notes && (
                            <div className="text-[11px] text-zinc-500">
                              {p.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-lg bg-white/8 px-2 py-0.5 text-xs text-zinc-200">
                            {p.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-emerald-400">
                          +{formatFCFA(p.amountFcfa)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <WhatsAppReceiptButton
                              clientName={p.clientName}
                              clientWhatsapp={p.clientWhatsapp}
                              amountPaidFcfa={p.amountFcfa}
                              paymentMethod={p.paymentMethod}
                              paymentDate={p.paymentDate}
                              planLabel={p.planLabel}
                              durationMonths={p.durationMonths}
                              endDate={p.endDate}
                              remainingFcfa={p.remainingToPayFcfa}
                              businessName={snapshot.settings.businessName}
                              label="Reçu"
                              compact
                            />
                            <button
                              onClick={() =>
                                handleDeletePayment(p.id, p.clientName)
                              }
                              title="Annuler le paiement"
                              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-red-500/15 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Revenue by Client */}
          <div className="glass-panel rounded-2xl p-5 xl:col-span-4">
            <h3 className="mb-4 text-sm font-bold text-white">
              Montants encaissés par client
            </h3>
            <div className="space-y-2.5">
              {revenueByClient.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0b0d13] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{c.name}</div>
                    <div className="text-[11px] text-zinc-400">
                      {c.subscriptionsCount} abonnement(s)
                      {c.remainingFcfa > 0 && (
                        <span className="ml-2 text-amber-300">
                          • Dû : {formatFCFA(c.remainingFcfa)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-emerald-400">
                    {formatFCFA(c.totalPaidFcfa)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DÉPENSES */}
      {activeTab === "depenses" && (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="flex flex-col gap-2 border-b border-white/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                Registre des dépenses &amp; coûts d&apos;achat Netflix
              </h3>
              <p className="text-xs text-zinc-400">
                Total supporté :{" "}
                <span className="font-mono font-bold text-red-400">
                  {formatFCFA(kpis.totalExpensesFcfa)}
                </span>
              </p>
            </div>
            <button
              onClick={openNewExpense}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E50914] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#c80711]"
            >
              <Plus className="h-3.5 w-3.5" />
              Nouvelle dépense
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/8 bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Montant</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {expenses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-xs text-zinc-500"
                    >
                      Aucune dépense enregistrée.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e) => {
                    const meta = getExpenseCategoryMeta(e.category);
                    return (
                      <tr key={e.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">
                          {formatDateFr(e.expenseDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-white">
                            {e.description}
                          </div>
                          {e.notes && (
                            <div className="text-[11px] text-zinc-500">
                              {e.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-red-400">
                          -{formatFCFA(e.amountFcfa)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEditExpense(e)}
                              title="Modifier"
                              className="rounded-lg border border-white/10 p-1.5 text-zinc-300 hover:bg-white/10"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() =>
                                handleDeleteExpense(e.id, e.description)
                              }
                              title="Supprimer"
                              className="rounded-lg border border-red-500/20 p-1.5 text-red-400 hover:bg-red-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Expense Modal (Add / Edit) */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-md rounded-2xl p-6">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-bold text-white">
                {editingExpenseId
                  ? "Modifier la dépense"
                  : "Ajouter une dépense"}
              </h2>
              <button
                onClick={() => setExpenseModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Catégorie
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={expDescription}
                  onChange={(e) => setExpDescription(e.target.value)}
                  placeholder="Ex: Achat Compte Netflix 4K (Compte C)"
                  className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#E50914]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Montant (FCFA) *
                  </label>
                  <FcfaInput
                    value={expAmount}
                    onChange={(val) => setExpAmount(val)}
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-[#E50914]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Notes (optionnel)
                </label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="Ex: Payé par carte virtuelle DJAMO / Wave"
                  className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={expSubmitting}
                  className="crimson-glow rounded-xl bg-[#E50914] px-5 py-2 text-sm font-semibold text-white hover:bg-[#c80711] disabled:opacity-50"
                >
                  {expSubmitting
                    ? "Enregistrement..."
                    : editingExpenseId
                      ? "Mettre à jour"
                      : "Ajouter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
