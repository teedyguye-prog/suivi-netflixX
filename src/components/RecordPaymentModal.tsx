"use client";

import React, { useState } from "react";
import { X, Wallet } from "lucide-react";
import { useBusiness } from "./BusinessContext";
import { getTodayDakar } from "@/lib/dates";
import { PAYMENT_METHODS, formatFCFA } from "@/lib/format";
import type {
  DashboardPayload,
  EnrichedClient,
  EnrichedSubscription,
} from "@/lib/analytics";
import { authFetch } from "@/lib/client-auth";

function RecordPaymentForm({
  snapshot,
  paymentModalSub,
  paymentModalClient,
  today,
  onClose,
  onSaved,
  showToast,
}: {
  snapshot: DashboardPayload | null;
  paymentModalSub: EnrichedSubscription | null;
  paymentModalClient: EnrichedClient | null;
  today: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const initialClientId =
    paymentModalSub?.clientId ??
    paymentModalClient?.id ??
    snapshot?.clients[0]?.id ??
    0;

  const initialAmount = paymentModalSub
    ? paymentModalSub.remainingToPayFcfa > 0
      ? paymentModalSub.remainingToPayFcfa
      : paymentModalSub.priceFcfa
    : paymentModalClient
      ? paymentModalClient.currentSubscription?.remainingToPayFcfa ||
        paymentModalClient.currentSubscription?.priceFcfa ||
        3000
      : 3000;

  const initialNotes = paymentModalSub
    ? `Règlement abonnement ${paymentModalSub.durationMonths} mois`
    : paymentModalClient
      ? "Paiement client"
      : "";

  const [selectedClientId, setSelectedClientId] =
    useState<number>(initialClientId);
  const [amountFcfa, setAmountFcfa] = useState<number>(initialAmount);
  const [paymentMethod, setPaymentMethod] = useState<string>("Wave");
  const [paymentDate, setPaymentDate] = useState<string>(today);
  const [reference, setReference] = useState<string>("");
  const [notes, setNotes] = useState<string>(initialNotes);
  const [submitting, setSubmitting] = useState(false);

  const clientName =
    paymentModalSub?.clientName ??
    paymentModalClient?.name ??
    snapshot?.clients.find((c) => c.id === selectedClientId)?.name ??
    "Client";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId || amountFcfa <= 0) {
      showToast("Veuillez saisir un montant valide.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          subscriptionId: paymentModalSub?.id ?? null,
          amountFcfa,
          paymentDate,
          paymentMethod,
          reference,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur paiement");

      showToast(
        `Paiement de ${formatFCFA(amountFcfa)} enregistré pour ${clientName}.`
      );
      await onSaved();
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur d'enregistrement.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
              <Wallet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Enregistrer un paiement
              </h2>
              <p className="text-xs text-zinc-400">{clientName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!paymentModalSub && !paymentModalClient && snapshot && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Client
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none"
              >
                {snapshot.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Montant reçu (FCFA)
              </label>
              <input
                type="number"
                min={100}
                step={100}
                required
                value={amountFcfa}
                onChange={(e) =>
                  setAmountFcfa(Math.max(0, Number(e.target.value)))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Date du paiement
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Méthode
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Référence (optionnel)
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Ex: TX-8492"
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting ? "Enregistrement..." : "Valider le paiement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RecordPaymentModal() {
  const {
    snapshot,
    paymentModalOpen,
    paymentModalSub,
    paymentModalClient,
    closePaymentModal,
    refresh,
    showToast,
  } = useBusiness();

  if (!paymentModalOpen) return null;

  return (
    <RecordPaymentForm
      key={`${paymentModalSub?.id ?? "none"}-${paymentModalClient?.id ?? "none"}`}
      snapshot={snapshot}
      paymentModalSub={paymentModalSub}
      paymentModalClient={paymentModalClient}
      today={snapshot?.today ?? getTodayDakar()}
      onClose={closePaymentModal}
      onSaved={refresh}
      showToast={showToast}
    />
  );
}
