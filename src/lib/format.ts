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

/**
 * Normalizes a Senegalese (or international) WhatsApp number for wa.me links.
 * e.g. "77 123 45 67" -> "221771234567"
 *      "+221 78 456 78 90" -> "221784567890"
 *      "00221761234567" -> "221761234567"
 */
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
  // Senegal local 9-digit mobile numbers start with 70, 75, 76, 77, 78, 33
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

export const DURATION_OPTIONS = [1, 2, 3, 4, 5] as const;
