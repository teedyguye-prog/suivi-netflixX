import type { AppSettings } from "@/db/schema";
import { formatDateFr } from "./dates";

export function formatFCFA(amount: number | string | null | undefined): string {
  const num = Math.round(Number(amount ?? 0));
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  })
    .format(num)
    .replace(/\u202f|\u00a0/g, " ");
  return `${formatted} FCFA`;
}

export function formatCompactFCFA(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(".0", "")} M`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} k`;
  }
  return `${sign}${abs}`;
}

export function normalizeWhatsAppDigits(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";

  if (digits.startsWith("00")) {
    return digits.slice(2);
  }
  if (hasPlus) {
    return digits;
  }
  if (digits.startsWith("221") && digits.length >= 12) {
    return digits;
  }
  if (digits.length === 9 && /^(70|75|76|77|78|33)/.test(digits)) {
    return `221${digits}`;
  }
  return digits;
}

export function formatPhoneDisplay(raw: string): string {
  const digits = normalizeWhatsAppDigits(raw);
  if (digits.startsWith("221") && digits.length === 12) {
    const local = digits.slice(3);
    return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }
  if (digits.length > 0) {
    return `+${digits}`;
  }
  return raw;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function fillWhatsAppTemplate(
  template: string,
  vars: {
    nom: string;
    dateFin?: string;
    dateDebut?: string;
    jours?: number;
    montant?: number;
    reste?: number;
  }
): string {
  return template
    .replace(/\{nom\}/g, vars.nom)
    .replace(/\{date_fin\}/g, vars.dateFin ? formatDateFr(vars.dateFin) : "")
    .replace(
      /\{date_debut\}/g,
      vars.dateDebut ? formatDateFr(vars.dateDebut) : ""
    )
    .replace(/\{jours\}/g, String(Math.max(0, vars.jours ?? 0)))
    .replace(/\{montant\}/g, formatFCFA(vars.montant ?? 0))
    .replace(/\{reste\}/g, formatFCFA(vars.reste ?? 0));
}

export function buildWhatsAppAccessMessage(opts: {
  businessName?: string;
  clientName: string;
  email: string;
  password: string;
  profileSlot?: number | null;
  profilePin?: string;
  endDate?: string;
}): string {
  const header = opts.businessName?.trim() || "NETFLIX BUSINESS MANAGER";
  const lines = [
    `🎬 *Vos accès Netflix — ${header}*`,
    ``,
    `Bonjour ${opts.clientName}, voici vos identifiants de connexion :`,
    `• *Email :* ${opts.email}`,
    `• *Mot de passe :* ${opts.password || "(voir avec le gérant)"}`,
  ];
  if (opts.profileSlot) {
    lines.push(`• *Profil attribué :* Profil ${opts.profileSlot}`);
  }
  if (opts.profilePin?.trim()) {
    lines.push(`• *Code PIN du profil :* ${opts.profilePin.trim()}`);
  }
  if (opts.endDate) {
    lines.push(`• *Valable jusqu'au :* ${formatDateFr(opts.endDate)}`);
  }
  lines.push(
    ``,
    `Merci d'utiliser uniquement votre profil attribué et de ne pas modifier les paramètres du compte. Bon visionnage ! 🍿`
  );
  return lines.join("\n");
}

export function buildWhatsAppReceiptMessage(opts: {
  businessName?: string;
  clientName: string;
  amountPaidFcfa: number;
  paymentMethod?: string;
  paymentDate?: string;
  planLabel?: string;
  durationMonths?: number;
  endDate?: string;
  remainingFcfa?: number;
}): string {
  const header = opts.businessName?.trim() || "NETFLIX BUSINESS MANAGER";
  const lines = [
    `✅ *REÇU DE PAIEMENT — ${header}*`,
    ``,
    `Bonjour ${opts.clientName}, nous confirmons la bonne réception de votre règlement :`,
    `• *Montant payé :* ${formatFCFA(opts.amountPaidFcfa)}${
      opts.paymentMethod ? ` (${opts.paymentMethod})` : ""
    }`,
  ];
  if (opts.paymentDate) {
    lines.push(`• *Date de paiement :* ${formatDateFr(opts.paymentDate)}`);
  }
  if (opts.planLabel || opts.durationMonths) {
    lines.push(
      `• *Formule :* ${opts.planLabel || "Netflix Premium 4K"}${
        opts.durationMonths ? ` (${opts.durationMonths} mois)` : ""
      }`
    );
  }
  if (opts.endDate) {
    lines.push(`• *Expiration :* ${formatDateFr(opts.endDate)}`);
  }
  if (typeof opts.remainingFcfa === "number") {
    lines.push(
      opts.remainingFcfa > 0
        ? `• *Reste à régler :* ${formatFCFA(opts.remainingFcfa)}`
        : `• *Statut :* Soldé en totalité ✅`
    );
  }
  lines.push(``, `Merci pour votre confiance ! 🙏`);
  return lines.join("\n");
}

export function getPriceForDuration(
  settings: Partial<AppSettings> | undefined | null,
  months: number
): number {
  const unit = settings?.price1Month ?? 3000;
  if (!settings) return months * unit;
  const map: Record<number, number | undefined> = {
    1: settings.price1Month,
    2: settings.price2Months,
    3: settings.price3Months,
    4: settings.price4Months,
    5: settings.price5Months,
    6: settings.price6Months,
    12: settings.price12Months,
  };
  return map[months] ?? months * unit;
}

export const EXPENSE_CATEGORIES = [
  {
    value: "netflix_account",
    label: "Achat comptes Netflix",
    badgeClass: "bg-red-500/15 text-red-400 border-red-500/25",
  },
  {
    value: "marketing",
    label: "Publicité & Marketing",
    badgeClass: "bg-purple-500/15 text-purple-400 border-purple-500/25",
  },
  {
    value: "telecom",
    label: "Connexion & Télécom",
    badgeClass: "bg-sky-500/15 text-sky-400 border-sky-500/25",
  },
  {
    value: "transfer_fees",
    label: "Frais Wave / Orange Money",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/25",
  },
  {
    value: "other",
    label: "Autres dépenses",
    badgeClass: "bg-zinc-500/15 text-zinc-300 border-zinc-500/25",
  },
] as const;

export function getExpenseCategoryMeta(category: string) {
  return (
    EXPENSE_CATEGORIES.find((c) => c.value === category) ??
    EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]
  );
}

export const PAYMENT_METHODS = [
  "Wave",
  "Orange Money",
  "Free Money",
  "Espèces",
  "Autre",
] as const;

export const DURATION_OPTIONS = [1, 2, 3, 4, 5, 6, 12] as const;
