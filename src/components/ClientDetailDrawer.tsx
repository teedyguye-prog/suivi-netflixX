"use client";

import React, { useState } from "react";
import {
  X,
  RefreshCw,
  Edit3,
  Trash2,
  Wallet,
  Calendar,
  History,
  FileText,
  Smartphone,
  Tv,
  KeyRound,
} from "lucide-react";
import { useBusiness } from "./BusinessContext";
import {
  StatusBadge,
  PaymentStatusBadge,
  WhatsAppActionButton,
  WhatsAppAccessButton,
  WhatsAppReceiptButton,
} from "./StatusBadge";
import { formatDateFr } from "@/lib/dates";
import { formatFCFA, formatPhoneDisplay } from "@/lib/format";
import { authFetch } from "@/lib/client-auth";

export function ClientDetailDrawer() {
  const {
    snapshot,
    drawerClient,
    closeClientDrawer,
    openEditClientModal,
    openRenewModal,
    openPaymentModal,
    refresh,
    showToast,
  } = useBusiness();

  const [deleting, setDeleting] = useState(false);

  if (!drawerClient || !snapshot) return null;

  const sub = drawerClient.currentSubscription;
  const clientPayments = snapshot.payments.filter(
    (p) => p.clientId === drawerClient.id
  );
  const latestPayment = clientPayments[0];

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Supprimer définitivement le client "${drawerClient.name}" et tout son historique ?`
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await authFetch(`/api/clients/${drawerClient.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erreur lors de la suppression.");
      showToast(`Client ${drawerClient.name} supprimé.`);
      closeClientDrawer();
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erreur suppression.",
        "error"
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-white/10 bg-[#0b0d13] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 p-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#E50914] to-rose-900 text-base font-bold text-white">
                {drawerClient.name
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">
                  {drawerClient.name}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-mono">
                    {formatPhoneDisplay(drawerClient.whatsapp)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={closeClientDrawer}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2">
            {sub && (
              <>
                <button
                  onClick={() => openRenewModal(sub)}
                  className="crimson-glow flex items-center gap-1.5 rounded-xl bg-[#E50914] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#c80711]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Renouveler
                </button>
                <WhatsAppActionButton
                  subscription={sub}
                  settings={snapshot.settings}
                  label="Rappel WhatsApp"
                />
                <WhatsAppAccessButton
                  subscription={sub}
                  businessName={snapshot.settings.businessName}
                  label="Envoyer accès"
                />
                {latestPayment && (
                  <WhatsAppReceiptButton
                    clientName={drawerClient.name}
                    clientWhatsapp={drawerClient.whatsapp}
                    amountPaidFcfa={latestPayment.amountFcfa}
                    paymentMethod={latestPayment.paymentMethod}
                    paymentDate={latestPayment.paymentDate}
                    planLabel={sub.planLabel}
                    durationMonths={sub.durationMonths}
                    endDate={sub.endDate}
                    remainingFcfa={sub.remainingToPayFcfa}
                    businessName={snapshot.settings.businessName}
                    label="Reçu WhatsApp"
                  />
                )}
                {sub.remainingToPayFcfa > 0 && (
                  <button
                    onClick={() => openPaymentModal({ subscription: sub })}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Encaisser {formatFCFA(sub.remainingToPayFcfa)}
                  </button>
                )}
              </>
            )}
            <button
              onClick={() => openEditClientModal(drawerClient)}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Modifier
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Supprimer
            </button>
          </div>

          {/* Current Subscription Card */}
          {sub && (
            <div className="rounded-2xl border border-white/10 bg-[#12151e] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Abonnement actuel
                  </span>
                  <h3 className="mt-0.5 text-sm font-bold text-white">
                    {sub.planLabel} ({sub.durationMonths} mois)
                  </h3>
                </div>
                <StatusBadge statusInfo={sub.statusInfo} showDetail />
              </div>

              {(sub.netflixAccountName || sub.profileSlot || sub.profilePin) && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/8 bg-[#0b0d13] px-3.5 py-2.5 text-xs">
                  {sub.netflixAccountName && (
                    <span className="inline-flex items-center gap-1.5 text-zinc-200">
                      <Tv className="h-3.5 w-3.5 text-[#E50914]" />
                      <strong>{sub.netflixAccountName}</strong>
                      {sub.netflixEmail ? (
                        <span className="font-mono text-zinc-400">
                          ({sub.netflixEmail})
                        </span>
                      ) : null}
                    </span>
                  )}
                  {sub.profileSlot && (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 font-semibold text-white">
                      Profil {sub.profileSlot}
                    </span>
                  )}
                  {sub.profilePin && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-sky-300">
                      <KeyRound className="h-3 w-3" />
                      PIN: {sub.profilePin}
                    </span>
                  )}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex justify-between text-xs text-zinc-400">
                  <span>Début : {formatDateFr(sub.startDate)}</span>
                  <span>Fin : {formatDateFr(sub.endDate)}</span>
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

              <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-3 text-xs">
                <div>
                  <span className="text-zinc-500">Tarif</span>
                  <div className="mt-0.5 font-mono font-semibold text-white">
                    {formatFCFA(sub.priceFcfa)}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500">Payé</span>
                  <div className="mt-0.5 font-mono font-semibold text-emerald-400">
                    {formatFCFA(sub.paidAmountFcfa)}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500">Statut paiement</span>
                  <div className="mt-0.5">
                    <PaymentStatusBadge
                      status={sub.paymentStatus}
                      remainingFcfa={sub.remainingToPayFcfa}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="rounded-xl border border-white/10 bg-[#12151e]/60 p-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <FileText className="h-3.5 w-3.5 text-zinc-400" />
              Notes client
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              {drawerClient.notes || "Aucune note enregistrée."}
            </p>
          </div>

          {/* Subscription & Renewal History */}
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <History className="h-3.5 w-3.5" />
              Historique des abonnements &amp; renouvellements (
              {drawerClient.subscriptionHistory.length})
            </h4>
            <div className="space-y-2">
              {drawerClient.subscriptionHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-[#12151e]/70 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-white">
                      <span>{h.durationMonths} mois</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        {h.kind === "renewal" ? "Renouvellement" : "Initial"}
                      </span>
                      {h.isCurrent && (
                        <span className="rounded bg-[#E50914]/20 px-1.5 py-0.5 text-[10px] text-red-300">
                          Actuel
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-zinc-400">
                      <Calendar className="h-3 w-3" />
                      {formatDateFr(h.startDate)} → {formatDateFr(h.endDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-zinc-200">
                      {formatFCFA(h.priceFcfa)}
                    </div>
                    <PaymentStatusBadge
                      status={h.paymentStatus}
                      remainingFcfa={h.remainingToPayFcfa}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payments History */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Wallet className="h-3.5 w-3.5" />
                Paiements reçus ({clientPayments.length}) • Total :{" "}
                <span className="font-mono text-emerald-400">
                  {formatFCFA(drawerClient.totalPaidFcfa)}
                </span>
              </h4>
              <button
                onClick={() => openPaymentModal({ client: drawerClient })}
                className="text-xs font-medium text-emerald-400 hover:underline"
              >
                + Ajouter paiement
              </button>
            </div>
            <div className="space-y-2">
              {clientPayments.length === 0 ? (
                <p className="rounded-xl border border-white/5 bg-[#12151e]/40 p-4 text-center text-xs text-zinc-500">
                  Aucun paiement enregistré pour ce client.
                </p>
              ) : (
                clientPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#12151e]/70 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-white">
                        {p.paymentMethod}
                        {p.reference ? (
                          <span className="ml-2 font-mono text-[10px] text-zinc-500">
                            #{p.reference}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-zinc-400">
                        {formatDateFr(p.paymentDate)}
                        {p.notes ? ` • ${p.notes}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-emerald-400">
                        +{formatFCFA(p.amountFcfa)}
                      </span>
                      <WhatsAppReceiptButton
                        clientName={drawerClient.name}
                        clientWhatsapp={drawerClient.whatsapp}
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
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
