"use client";

import React, { useState } from "react";
import {
  X,
  Calendar,
  Smartphone,
  User,
  Wallet,
  Tv,
  KeyRound,
} from "lucide-react";
import { useBusiness, type NewClientPrefill } from "./BusinessContext";
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import {
  DURATION_OPTIONS,
  PAYMENT_METHODS,
  formatFCFA,
  getPriceForDuration,
} from "@/lib/format";
import type { EnrichedClient, EnrichedNetflixAccount } from "@/lib/analytics";
import type { AppSettings } from "@/db/schema";
import { authFetch } from "@/lib/client-auth";
import { FcfaInput } from "./FcfaInput";

function QuickClientForm({
  editingClient,
  prefill,
  netflixAccounts,
  settings,
  today,
  onClose,
  onSaved,
  showToast,
}: {
  editingClient: EnrichedClient | null;
  prefill?: NewClientPrefill | null;
  netflixAccounts: EnrichedNetflixAccount[];
  settings?: AppSettings;
  today: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const initialSub = editingClient?.currentSubscription;
  const initialDuration = initialSub?.durationMonths ?? 1;
  const initialPrice =
    initialSub?.priceFcfa ?? getPriceForDuration(settings, 1);
  const initialStart = initialSub?.startDate ?? today;
  const initialEnd =
    initialSub?.endDate ?? addMonthsSafe(initialStart, initialDuration);

  const initialAccId =
    initialSub?.netflixAccountId ?? prefill?.netflixAccountId ?? null;
  const initialSlot = initialSub?.profileSlot ?? prefill?.profileSlot ?? null;

  const initialAccObj = initialAccId
    ? netflixAccounts.find((a) => a.id === initialAccId)
    : undefined;

  const defaultPlanLabel =
    initialSub?.planLabel ||
    (initialAccObj
      ? `${initialAccObj.accountName}${
          initialSlot ? ` • Profil ${initialSlot}` : ""
        }`
      : "Netflix Premium 4K • 1 Profil");

  const [name, setName] = useState(editingClient?.name ?? "");
  const [whatsapp, setWhatsapp] = useState(editingClient?.whatsapp ?? "+221 ");
  const [notes, setNotes] = useState(editingClient?.notes ?? "");
  const [durationMonths, setDurationMonths] = useState<number>(initialDuration);
  const [startDate, setStartDate] = useState<string>(initialStart);
  const [endDate, setEndDate] = useState<string>(initialEnd);
  const [priceFcfa, setPriceFcfa] = useState<number>(initialPrice);
  const [planLabel, setPlanLabel] = useState(defaultPlanLabel);

  const [netflixAccountId, setNetflixAccountId] = useState<number | null>(
    initialAccId
  );
  const [profileSlot, setProfileSlot] = useState<number | null>(initialSlot);
  const [profilePin, setProfilePin] = useState<string>(
    initialSub?.profilePin ?? ""
  );

  const [paymentMode, setPaymentMode] = useState<"full" | "partial" | "unpaid">(
    "full"
  );
  const [amountPaidNow, setAmountPaidNow] = useState<number>(initialPrice);
  const [paymentMethod, setPaymentMethod] = useState<string>("Wave");
  const [submitting, setSubmitting] = useState(false);

  const selectedAccount = netflixAccountId
    ? netflixAccounts.find((a) => a.id === netflixAccountId) ?? null
    : null;

  const handleSelectDuration = (m: number) => {
    setDurationMonths(m);
    setEndDate(addMonthsSafe(startDate, m));
    const defaultPrice = getPriceForDuration(settings, m);
    setPriceFcfa(defaultPrice);
    if (paymentMode === "full") {
      setAmountPaidNow(defaultPrice);
    }
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (nextStart) {
      setEndDate(addMonthsSafe(nextStart, durationMonths));
    }
  };

  const handleAccountChange = (nextIdStr: string) => {
    const nextId = nextIdStr ? Number(nextIdStr) : null;
    setNetflixAccountId(nextId);
    if (!nextId) {
      setProfileSlot(null);
      return;
    }
    const acc = netflixAccounts.find((a) => a.id === nextId);
    if (acc) {
      const firstFree = acc.slots.find((s) => !s.occupant)?.slot ?? 1;
      setProfileSlot(firstFree);
      setPlanLabel(`${acc.accountName} • Profil ${firstFree}`);
    }
  };

  const handleSelectSlot = (slot: number) => {
    setProfileSlot(slot);
    if (selectedAccount) {
      setPlanLabel(`${selectedAccount.accountName} • Profil ${slot}`);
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
            endDate,
            priceFcfa,
            planLabel,
            netflixAccountId,
            profileSlot,
            profilePin: profilePin.trim(),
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
            endDate,
            priceFcfa,
            planLabel,
            netflixAccountId,
            profileSlot,
            profilePin: profilePin.trim(),
            amountPaidNow: paidNow,
            paymentMethod,
            paymentDate: today,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erreur création");
        showToast(
          `Client ${name} ajouté avec succès (${durationMonths} mois).`
        );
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
      <div className="glass-panel relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {editingClient ? "Modifier le client" : "Nouveau client Netflix"}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Durées 1 à 12 mois, date de fin modifiable et attribution directe de profil.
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
              Durée de l&apos;abonnement
            </label>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {DURATION_OPTIONS.map((m) => {
                const active = durationMonths === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectDuration(m)}
                    className={`rounded-xl border px-2 py-2 text-center transition ${
                      active
                        ? "border-[#E50914] bg-[#E50914]/20 text-white shadow-inner"
                        : "border-white/10 bg-[#0a0c10] text-zinc-400 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {m === 12 ? "1 an" : `${m} mois`}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                      {formatFCFA(getPriceForDuration(settings, m)).replace(
                        " FCFA",
                        ""
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                Date de début
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none transition focus:border-[#E50914]"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                Date de fin (modifiable)
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-emerald-500/30 bg-[#0a0c10] px-3 py-2.5 text-sm text-white outline-none transition focus:border-emerald-400"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <Wallet className="h-3.5 w-3.5 text-zinc-400" />
                Montant (FCFA)
              </label>
              <FcfaInput
                value={priceFcfa}
                onChange={(val) => {
                  setPriceFcfa(val);
                  if (paymentMode === "full") setAmountPaidNow(val);
                }}
                className="w-full rounded-xl border border-white/10 bg-[#0a0c10] px-3 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#E50914]"
              />
            </div>
          </div>

          {/* Attribution Compte Netflix & Profil */}
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0a0c10]/70 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <Tv className="h-3.5 w-3.5 text-[#E50914]" />
                Compte Netflix maître &amp; Profil attribué
              </span>
              {netflixAccounts.length === 0 && (
                <span className="text-[11px] text-zinc-500">
                  (Ajoutez vos comptes dans l&apos;onglet Comptes Netflix)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Choisir un compte Netflix
                </label>
                <select
                  value={netflixAccountId ?? ""}
                  onChange={(e) => handleAccountChange(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#12151e] px-3 py-2 text-sm text-white outline-none"
                >
                  <option value="">— Saisie libre (sans compte lié) —</option>
                  {netflixAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountName} ({acc.email}) • {acc.freeCount}/
                      {acc.maxProfiles} libre(s)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] text-zinc-400">
                  <KeyRound className="h-3 w-3" />
                  Code PIN profil
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={profilePin}
                  onChange={(e) => setProfilePin(e.target.value)}
                  placeholder="Ex: 1234"
                  className="w-full rounded-xl border border-white/10 bg-[#12151e] px-3 py-2 font-mono text-sm text-white placeholder-zinc-500 outline-none"
                />
              </div>
            </div>

            {selectedAccount && (
              <div>
                <label className="mb-1.5 block text-[11px] text-zinc-400">
                  Sélectionner le profil sur {selectedAccount.accountName} :
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {selectedAccount.slots.map((s) => {
                    const isSelf =
                      editingClient && s.occupant?.clientId === editingClient.id;
                    const isBusy = Boolean(s.occupant && !isSelf);
                    const isSelected = profileSlot === s.slot;

                    return (
                      <button
                        key={s.slot}
                        type="button"
                        onClick={() => handleSelectSlot(s.slot)}
                        className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                          isSelected
                            ? "border-[#E50914] bg-[#E50914]/20 text-white"
                            : isBusy
                              ? "border-amber-500/25 bg-amber-500/8 text-amber-200 hover:border-amber-500/40"
                              : "border-emerald-500/25 bg-emerald-500/8 text-emerald-300 hover:border-emerald-400/50"
                        }`}
                      >
                        <div className="font-bold">Profil {s.slot}</div>
                        <div className="truncate text-[10px] opacity-85">
                          {isSelf
                            ? "Ce client"
                            : isBusy
                              ? s.occupant?.clientName
                              : "Libre ✅"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Libellé affiché (Formule / Profil)
              </label>
              <input
                type="text"
                value={planLabel}
                onChange={(e) => setPlanLabel(e.target.value)}
                placeholder="Ex: Compte Alpha 4K • Profil 2"
                className="w-full rounded-xl border border-white/10 bg-[#12151e] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#E50914]"
              />
            </div>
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
                    <FcfaInput
                      value={amountPaidNow}
                      disabled={paymentMode === "full"}
                      onChange={(val) => setAmountPaidNow(val)}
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
              placeholder="Ex: Appareil TV salon, paie toujours par Wave..."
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

  const modalKey = clientModalState.editingClient
    ? `edit-${clientModalState.editingClient.id}`
    : `new-${clientModalState.prefill?.netflixAccountId ?? 0}-${
        clientModalState.prefill?.profileSlot ?? 0
      }`;

  return (
    <QuickClientForm
      key={modalKey}
      editingClient={clientModalState.editingClient}
      prefill={clientModalState.prefill}
      netflixAccounts={snapshot?.netflixAccounts ?? []}
      settings={snapshot?.settings}
      today={snapshot?.today ?? getTodayDakar()}
      onClose={closeClientModal}
      onSaved={refresh}
      showToast={showToast}
    />
  );
}
