"use client";

import React, { useState } from "react";
import { X, Calendar, Smartphone, User, Wallet, Sparkles } from "lucide-react";
import { useBusiness } from "./BusinessContext";
import { addMonthsSafe, formatDateFr, getTodayDakar } from "@/lib/dates";
import { DURATION_OPTIONS, PAYMENT_METHODS, formatFCFA } from "@/lib/format";
import type { EnrichedClient } from "@/lib/analytics";
import type { AppSettings } from "@/db/schema";
import { authFetch } from "@/lib/client-auth";

function QuickClientForm({
  editingClient,
  settings,
  today,
  onClose,
  onSaved,
  showToast,
}: {
  editingClient: EnrichedClient | null;
  settings?: AppSettings;
  today: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const getPriceForDuration = (m: number) => {
    if (!settings) return m * 3000;
    const map: Record<number, number> = {
      1: settings.price1Month,
      2: settings.price2Months,
      3: settings.price3Months,
      4: settings.price4Months,
      5: settings.price5Months,
    };
    return map[m] ?? m * 3000;
  };

  const initialSub = editingClient?.currentSubscription;
  const initialDuration = initialSub?.durationMonths ?? 1;
  const initialPrice = initialSub?.priceFcfa ?? getPriceForDuration(1);

  const [name, setName] = useState(editingClient?.name ?? "");
  const [whatsapp, setWhatsapp] = useState(editingClient?.whatsapp ?? "+221 ");
  const [notes, setNotes] = useState(editingClient?.notes ?? "");
  const [durationMonths, setDurationMonths] = useState<number>(initialDuration);
  const [startDate, setStartDate] = useState<string>(
    initialSub?.startDate ?? today
  );
  const [priceFcfa, setPriceFcfa] = useState<number>(initialPrice);
  const [planLabel, setPlanLabel] = useState(
    initialSub?.planLabel || "Netflix Premium 4K • 1 Profil"
  );
  const [paymentMode, setPaymentMode] = useState<"full" | "partial" | "unpaid">(
    "full"
  );
  const [amountPaidNow, setAmountPaidNow] = useState<number>(initialPrice);
  const [paymentMethod, setPaymentMethod] = useState<string>("Wave");
  const [submitting, setSubmitting] = useState(false);

  const endDatePreview = addMonthsSafe(startDate, durationMonths);

  const handleSelectDuration = (m: number) => {
    setDurationMonths(m);
    const defaultPrice = getPriceForDuration(m);
    setPriceFcfa(defaultPrice);
    if (paymentMode === "full") {
      setAmountPaidNow(defaultPrice);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !whatsapp.trim()) {
      showToast("Veuillez renseigner le nom et le numéro WhatsApp.", "error");
      return;
    }

    setSubmitting(true);
    try {
      if (editingClient) {
        const res = await authFetch(`/api/clients/${editingClient.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            whatsapp: whatsapp.trim(),
            notes: notes.trim(),
            durationMonths,
            startDate,
            priceFcfa,
            planLabel,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erreur modification");
        showToast(`Client ${name} mis à jour.`);
      } else {
        const paidNow =
          paymentMode === "full"
            ? priceFcfa
            : paymentMode === "unpaid"
              ? 0
              : Math.min(priceFcfa, Math.max(0, amountPaidNow));

        const res = await authFetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            whatsapp: whatsapp.trim(),
            notes: notes.trim(),
            durationMonths,
            startDate,
            priceFcfa,
            planLabel,
            amountPaidNow: paidNow,
            paymentMethod,
            paymentDate: today,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erreur création");
        showToast(`Client ${name} ajouté avec succès (${durationMonths} mois).`);
      }

      await onSaved();
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Une erreur est survenue.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-panel relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {editingClient ? "Modifier le client" : "Nouveau client Netflix"}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Calcul automatique de la date de fin et suivi en FCFA.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <User className="h-3.5 w-3.5 text-zinc-400" />
                Nom complet *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Moussa Diop"
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                Numéro WhatsApp *
              </label>
              <input
                type="text"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+221 77 123 45 67"
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-zinc-300">
              Durée de l&apos;abonnement (1 à 5 mois)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {DURATION_OPTIONS.map((m) => {
                const active = durationMonths === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectDuration(m)}
                    className={`rounded-xl border px-2 py-2.5 text-center transition ${
                      active
                        ? "border-[#E50914] bg-[#E50914]/20 text-white shadow-inner"
                        : "border-white/10 bg-[#0a0c10] text-zinc-400 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <div className="text-sm font-bold">{m} mois</div>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                      {formatFCFA(getPriceForDuration(m)).replace(" FCFA", "")}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                Date de début
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#E50914]"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Wallet className="h-3.5 w-3.5 text-zinc-400" />
                Montant de la formule (FCFA)
              </label>
              <input
                type="number"
                min={0}
                step={100}
                required
                value={priceFcfa}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setPriceFcfa(val);
                  if (paymentMode === "full") setAmountPaidNow(val);
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#E50914]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/8 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <Sparkles className="h-4 w-4" />
              <span>Date de fin calculée automatiquement :</span>
            </div>
            <span className="font-mono text-sm font-bold text-white">
              {formatDateFr(endDatePreview)}
            </span>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Formule / Profil attribué
            </label>
            <input
              type="text"
              value={planLabel}
              onChange={(e) => setPlanLabel(e.target.value)}
              placeholder="Ex: Netflix Premium 4K • Profil 2"
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]"
            />
          </div>

          {!editingClient && (
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#0a0c10]/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-200">
                  Encaissement du paiement
                </span>
                <div className="flex gap-1.5">
                  {[
                    { id: "full", label: "Payé en totalité" },
                    { id: "partial", label: "Paiement partiel" },
                    { id: "unpaid", label: "Non enregistré" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setPaymentMode(opt.id as "full" | "partial" | "unpaid");
                        if (opt.id === "full") setAmountPaidNow(priceFcfa);
                        if (opt.id === "unpaid") setAmountPaidNow(0);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        paymentMode === opt.id
                          ? "bg-[#E50914] text-white"
                          : "bg-white/5 text-zinc-400 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMode !== "unpaid" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Montant encaissé (FCFA)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={priceFcfa}
                      value={amountPaidNow}
                      disabled={paymentMode === "full"}
                      onChange={(e) =>
                        setAmountPaidNow(Math.max(0, Number(e.target.value)))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#12151e] px-3 py-2 font-mono text-sm text-white outline-none disabled:opacity-70"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Mode de paiement
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#12151e] px-3 py-2 text-sm text-white outline-none"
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

              {paymentMode === "unpaid" && (
                <p className="text-xs text-amber-300/90">
                  Ce client apparaîtra dans la section &laquo; Paiements non enregistrés &raquo; des Alertes.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
              Notes sur le client
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Appareil TV salon, code PIN 1234, paie par Wave..."
              className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="crimson-glow rounded-xl bg-[#E50914] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c80711] disabled:opacity-50"
            >
              {submitting
                ? "Enregistrement..."
                : editingClient
                  ? "Enregistrer les modifications"
                  : "Ajouter le client"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickClientModal() {
  const {
    snapshot,
    clientModalState,
    closeClientModal,
    refresh,
    showToast,
  } = useBusiness();

  if (!clientModalState.open) return null;

  return (
    <QuickClientForm
      key={clientModalState.editingClient?.id ?? "new"}
      editingClient={clientModalState.editingClient}
      settings={snapshot?.settings}
      today={snapshot?.today ?? getTodayDakar()}
      onClose={closeClientModal}
      onSaved={refresh}
      showToast={showToast}
    />
  );
}
