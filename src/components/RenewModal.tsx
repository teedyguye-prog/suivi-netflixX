"use client";

import React, { useState } from "react";
import { X, RefreshCw, Calendar } from "lucide-react";
import { useBusiness } from "./BusinessContext";
import { addMonthsSafe, formatDateFr, getTodayDakar } from "@/lib/dates";
import {
  DURATION_OPTIONS,
  PAYMENT_METHODS,
  formatFCFA,
  getPriceForDuration,
} from "@/lib/format";
import type { EnrichedSubscription } from "@/lib/analytics";
import type { AppSettings } from "@/db/schema";
import { authFetch } from "@/lib/client-auth";
import { FcfaInput } from "./FcfaInput";

function RenewForm({
  sub,
  settings,
  today,
  onClose,
  onSaved,
  showToast,
}: {
  sub: EnrichedSubscription;
  settings?: AppSettings;
  today: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const initialDur = sub.durationMonths || 1;
  const initialPrice = getPriceForDuration(settings, initialDur);
  const initialStart = sub.endDate >= today ? sub.endDate : today;
  const initialEnd = addMonthsSafe(initialStart, initialDur);

  const [durationMonths, setDurationMonths] = useState(initialDur);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [priceFcfa, setPriceFcfa] = useState(initialPrice);
  const [recordPaymentNow, setRecordPaymentNow] = useState(true);
  const [amountPaidNow, setAmountPaidNow] = useState(initialPrice);
  const [paymentMethod, setPaymentMethod] = useState("Wave");
  const [submitting, setSubmitting] = useState(false);

  const handleSelectDuration = (m: number) => {
    setDurationMonths(m);
    setEndDate(addMonthsSafe(startDate, m));
    const p = getPriceForDuration(settings, m);
    setPriceFcfa(p);
    setAmountPaidNow(p);
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (nextStart) {
      setEndDate(addMonthsSafe(nextStart, durationMonths));
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/subscriptions/${sub.id}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durationMonths,
          startDate,
          endDate,
          priceFcfa,
          amountPaidNow: recordPaymentNow ? amountPaidNow : 0,
          paymentMethod,
          paymentDate: today,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erreur renouvellement");
      showToast(
        `Abonnement de ${sub.clientName} renouvelé (${durationMonths} mois) jusqu'au ${formatDateFr(
          endDate
        )}.`
      );
      await onSaved();
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur lors du renouvellement.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-lg rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E50914]/20 text-[#E50914]">
              <RefreshCw className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Renouvellement rapide
              </h2>
              <p className="text-xs text-zinc-400">
                Client :{" "}
                <span className="font-semibold text-zinc-200">
                  {sub.clientName}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-zinc-300">
              Durée du renouvellement
            </label>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {DURATION_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectDuration(m)}
                  className={`rounded-xl border px-2 py-2 text-center transition ${
                    durationMonths === m
                      ? "border-[#E50914] bg-[#E50914]/20 text-white"
                      : "border-white/10 bg-[#0a0c10] text-zinc-400 hover:text-white"
                  }`}
                >
                  <div className="text-xs font-bold">
                    {m === 12 ? "1 an" : `${m}m`}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                    {formatFCFA(getPriceForDuration(settings, m)).replace(
                      " FCFA",
                      ""
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-zinc-300">
                <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                Début
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2 text-sm text-white outline-none focus:border-[#E50914]"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-emerald-300">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                Expiration
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-emerald-500/30 bg-[#0a0c10] px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Tarif (FCFA)
              </label>
              <FcfaInput
                value={priceFcfa}
                onChange={(v) => {
                  setPriceFcfa(v);
                  setAmountPaidNow(v);
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2 font-mono text-sm text-white outline-none focus:border-[#E50914]"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0a0c10]/80 p-3.5">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">
                Encaisser le paiement maintenant
              </span>
              <input
                type="checkbox"
                checked={recordPaymentNow}
                onChange={(e) => setRecordPaymentNow(e.target.checked)}
                className="h-4 w-4 accent-[#E50914]"
              />
            </label>

            {recordPaymentNow && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Montant payé (FCFA)
                  </label>
                  <FcfaInput
                    value={amountPaidNow}
                    onChange={(val) => setAmountPaidNow(val)}
                    className="w-full rounded-lg border border-white/10 bg-[#12151e] px-3 py-1.5 font-mono text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Méthode
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#12151e] px-3 py-1.5 text-sm text-white outline-none"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <p className="text-[11px] text-zinc-500">
            Note comptable : ce renouvellement conserve l&apos;historique précédent et n&apos;ajoute aucune dépense en double.
          </p>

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
              className="crimson-glow flex items-center gap-2 rounded-xl bg-[#E50914] px-5 py-2 text-sm font-semibold text-white hover:bg-[#c80711] disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
              {submitting ? "Renouvellement..." : "Confirmer le renouvellement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RenewModal() {
  const { snapshot, renewModalSub, closeRenewModal, refresh, showToast } =
    useBusiness();

  if (!renewModalSub) return null;

  return (
    <RenewForm
      key={renewModalSub.id}
      sub={renewModalSub}
      settings={snapshot?.settings}
      today={snapshot?.today ?? getTodayDakar()}
      onClose={closeRenewModal}
      onSaved={refresh}
      showToast={showToast}
    />
  );
}
