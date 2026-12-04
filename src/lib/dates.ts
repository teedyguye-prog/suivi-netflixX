export type SubscriptionStatusKey =
  | "active"
  | "expiring_7d"
  | "expiring_3d"
  | "expiring_24h"
  | "expired";

export type SubscriptionColor = "green" | "orange" | "red";

export interface SubscriptionStatusInfo {
  status: SubscriptionStatusKey;
  category: "active" | "expiring" | "expired";
  color: SubscriptionColor;
  daysRemaining: number;
  label: string;
  detailLabel: string;
  urgencyRank: number; // Lower = more urgent for sorting
}

export function getTodayDakar(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dakar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function parseDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const clean = dateStr.slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) {
    const today = getTodayDakar();
    const [ty, tm, td] = today.split("-").map(Number);
    return { year: ty, month: tm, day: td };
  }
  return { year: y, month: m, day: d };
}

export function toDateString(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

/**
 * Adds `months` calendar months safely without overflow
 * e.g. 2026-01-31 + 1 month => 2026-02-28
 */
export function addMonthsSafe(startDateStr: string, months: number): string {
  const { year, month, day } = parseDateParts(startDateStr);
  const zeroBasedMonth = month - 1 + months;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const targetMonth = (zeroBasedMonth % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(day, maxDay);
  return toDateString(targetYear, targetMonth, targetDay);
}

export function addDays(dateStr: string, deltaDays: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const ms = Date.UTC(year, month - 1, day) + deltaDays * 86400000;
  const d = new Date(ms);
  return toDateString(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const f = parseDateParts(fromDateStr);
  const t = parseDateParts(toDateStr);
  const msFrom = Date.UTC(f.year, f.month - 1, f.day);
  const msTo = Date.UTC(t.year, t.month - 1, t.day);
  return Math.round((msTo - msFrom) / 86400000);
}

export function getSubscriptionStatus(
  endDateStr: string,
  todayStr: string = getTodayDakar()
): SubscriptionStatusInfo {
  const daysRemaining = diffDays(todayStr, endDateStr);

  if (daysRemaining < 0) {
    const abs = Math.abs(daysRemaining);
    return {
      status: "expired",
      category: "expired",
      color: "red",
      daysRemaining,
      label: "Expiré",
      detailLabel: abs === 1 ? "Expiré hier" : `Expiré depuis ${abs} j`,
      urgencyRank: 0,
    };
  }

  if (daysRemaining <= 1) {
    return {
      status: "expiring_24h",
      category: "expiring",
      color: "orange",
      daysRemaining,
      label: "Expire ≤ 24h",
      detailLabel:
        daysRemaining === 0 ? "Expire aujourd'hui" : "Expire demain (24h)",
      urgencyRank: 1,
    };
  }

  if (daysRemaining <= 3) {
    return {
      status: "expiring_3d",
      category: "expiring",
      color: "orange",
      daysRemaining,
      label: "Expire ≤ 3j",
      detailLabel: `Expire dans ${daysRemaining} jours`,
      urgencyRank: 2,
    };
  }

  if (daysRemaining <= 7) {
    return {
      status: "expiring_7d",
      category: "expiring",
      color: "orange",
      daysRemaining,
      label: "Expire ≤ 7j",
      detailLabel: `Expire dans ${daysRemaining} jours`,
      urgencyRank: 3,
    };
  }

  return {
    status: "active",
    category: "active",
    color: "green",
    daysRemaining,
    label: "Actif",
    detailLabel: `${daysRemaining} jours restants`,
    urgencyRank: 4,
  };
}

export function getProgressPercent(
  startDateStr: string,
  endDateStr: string,
  todayStr: string = getTodayDakar()
): number {
  const total = Math.max(1, diffDays(startDateStr, endDateStr));
  const elapsed = diffDays(startDateStr, todayStr);
  const remainingRatio = Math.max(0, Math.min(1, (total - elapsed) / total));
  return Math.round(remainingRatio * 100);
}

const FRENCH_MONTHS_SHORT = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

const FRENCH_MONTHS_LONG = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

export function formatDateFr(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${String(day).padStart(2, "0")} ${FRENCH_MONTHS_SHORT[month - 1]} ${year}`;
}

export function formatMonthLabelFr(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  if (!y || !m) return yearMonth;
  return `${FRENCH_MONTHS_SHORT[m - 1]} ${y}`;
}

export function formatMonthLongFr(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  if (!y || !m) return yearMonth;
  return `${FRENCH_MONTHS_LONG[m - 1]} ${y}`;
}

export function formatDateTimeFr(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Dakar",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/**
 * Monday-based ISO week start in Dakar time
 */
export function getWeekStartDakar(todayStr: string = getTodayDakar()): string {
  const { year, month, day } = parseDateParts(todayStr);
  const d = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = d.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return addDays(todayStr, diffToMonday);
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getYearKey(dateStr: string): string {
  return dateStr.slice(0, 4); // YYYY
}

export function getLastNMonthKeys(
  n: number,
  todayStr: string = getTodayDakar()
): string[] {
  const { year, month } = parseDateParts(todayStr);
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const zeroMonth = month - 1 - i;
    const y = year + Math.floor(zeroMonth / 12);
    const m = ((zeroMonth % 12) + 12) % 12 + 1;
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
  }
  return keys;
}
