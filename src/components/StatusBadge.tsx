"use client";

import React from "react";
import { MessageCircle, KeyRound, Receipt } from "lucide-react";
import type { SubscriptionStatusInfo } from "@/lib/dates";
import type { AppSettings } from "@/db/schema";
import type { EnrichedSubscription } from "@/lib/analytics";
import {
  buildWhatsAppUrl,
  fillWhatsAppTemplate,
  buildWhatsAppAccessMessage,
  buildWhatsAppReceiptMessage,
} from "@/lib/format";

export function StatusBadge({
  statusInfo,
  showDetail = false,
}: {
  statusInfo: SubscriptionStatusInfo;
  showDetail?: boolean;
}) {
  const styles =
    statusInfo.color === "green"
      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
      : statusInfo.color === "orange"
        ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
        : "bg-red-500/15 text-red-400 border-red-500/35";

  const dotClass =
    statusInfo.color === "green"
      ? "bg-emerald-400"
      : statusInfo.color === "orange"
        ? "bg-amber-400 animate-pulse-subtle"
        : "bg-red-500";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      <span>{showDetail ? statusInfo.detailLabel : statusInfo.label}</span>
    </span>
  );
}

export function PaymentStatusBadge({
  status,
  remainingFcfa,
}: {
  status: string;
  remainingFcfa?: number;
}) {
  if (status === "paid" || remainingFcfa === 0) {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
        Payé
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
        Partiel
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-400">
      Impayé
    </span>
  );
}

export function WhatsAppActionButton({
  subscription,
  settings,
  mode = "auto",
  compact = false,
  label = "WhatsApp",
}: {
  subscription: EnrichedSubscription;
  settings?: AppSettings | null;
  mode?: "auto" | "expiring" | "expired" | "unpaid";
  compact?: boolean;
  label?: string;
}) {
  const effectiveMode =
    mode !== "auto"
      ? mode
      : subscription.remainingToPayFcfa > 0
        ? "unpaid"
        : subscription.statusInfo.category === "expired"
          ? "expired"
          : "expiring";

  const template =
    effectiveMode === "unpaid"
      ? settings?.whatsappTemplateUnpaid ??
        "Bonjour {nom}, le règlement de {reste} FCFA pour votre abonnement Netflix est en attente."
      : effectiveMode === "expired"
        ? settings?.whatsappTemplateExpired ??
          "Bonjour {nom}, votre abonnement Netflix a expiré le {date_fin}. Renouvelez dès maintenant !"
        : subscription.statusInfo.category === "active"
          ? "Bonjour {nom}, merci pour votre confiance ! Votre abonnement Netflix est actif jusqu'au {date_fin}."
          : settings?.whatsappTemplateExpiring ??
            "Bonjour {nom}, votre abonnement Netflix arrive à expiration dans {jours} jour(s) (le {date_fin}). Souhaitez-vous le renouveler ?";

  const msg = fillWhatsAppTemplate(template, {
    nom: subscription.clientName,
    dateFin: subscription.endDate,
    dateDebut: subscription.startDate,
    jours: subscription.statusInfo.daysRemaining,
    montant: subscription.priceFcfa,
    reste: subscription.remainingToPayFcfa,
  });

  const url = buildWhatsAppUrl(subscription.clientWhatsapp, msg);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Contacter ${subscription.clientName} sur WhatsApp`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/12 font-medium text-emerald-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/20 hover:text-emerald-200 ${
        compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs"
      }`}
    >
      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </a>
  );
}

export function WhatsAppAccessButton({
  subscription,
  businessName,
  label = "Envoyer accès",
}: {
  subscription: EnrichedSubscription;
  businessName?: string;
  label?: string;
}) {
  if (!subscription.netflixEmail) return null;

  const msg = buildWhatsAppAccessMessage({
    businessName,
    clientName: subscription.clientName,
    email: subscription.netflixEmail,
    password: subscription.netflixPassword ?? "",
    profileSlot: subscription.profileSlot,
    profilePin: subscription.profilePin,
    endDate: subscription.endDate,
  });

  const url = buildWhatsAppUrl(subscription.clientWhatsapp, msg);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Envoyer les identifiants Netflix à ${subscription.clientName} sur WhatsApp`}
      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/12 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:border-sky-400/50 hover:bg-sky-500/20 hover:text-sky-200"
    >
      <KeyRound className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </a>
  );
}

export function WhatsAppReceiptButton({
  clientName,
  clientWhatsapp,
  amountPaidFcfa,
  paymentMethod,
  paymentDate,
  planLabel,
  durationMonths,
  endDate,
  remainingFcfa,
  businessName,
  label = "Reçu WhatsApp",
  compact = false,
}: {
  clientName: string;
  clientWhatsapp: string;
  amountPaidFcfa: number;
  paymentMethod?: string;
  paymentDate?: string;
  planLabel?: string;
  durationMonths?: number;
  endDate?: string;
  remainingFcfa?: number;
  businessName?: string;
  label?: string;
  compact?: boolean;
}) {
  if (!clientWhatsapp?.trim()) return null;

  const msg = buildWhatsAppReceiptMessage({
    businessName,
    clientName,
    amountPaidFcfa,
    paymentMethod,
    paymentDate,
    planLabel,
    durationMonths,
    endDate,
    remainingFcfa,
  });

  const url = buildWhatsAppUrl(clientWhatsapp, msg);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Envoyer le reçu de paiement à ${clientName} sur WhatsApp`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/12 font-medium text-emerald-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/20 hover:text-emerald-200 ${
        compact ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
      }`}
    >
      <Receipt className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
