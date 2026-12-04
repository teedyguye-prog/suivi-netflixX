import {
  db,
  netflixAccounts,
  clients,
  subscriptions,
  payments,
  expenses,
  activityLogs,
  appSettings,
  type AppSettings,
} from "@/db";
import { desc } from "drizzle-orm";
import {
  getTodayDakar,
  getWeekStartDakar,
  getMonthKey,
  getYearKey,
  getLastNMonthKeys,
  formatMonthLabelFr,
  getSubscriptionStatus,
  getProgressPercent,
  addDays,
  formatDateFr,
  type SubscriptionStatusInfo,
} from "@/lib/dates";
import { getExpenseCategoryMeta } from "@/lib/format";

export interface EnrichedSubscription {
  id: number;
  clientId: number;
  clientName: string;
  clientWhatsapp: string;
  netflixAccountId: number | null;
  netflixAccountName: string | null;
  netflixEmail: string | null;
  netflixPassword: string | null;
  profileSlot: number | null;
  profilePin: string;
  durationMonths: number;
  startDate: string;
  endDate: string;
  priceFcfa: number;
  paidAmountFcfa: number;
  remainingToPayFcfa: number;
  paymentStatus: string;
  kind: string;
  planLabel: string;
  notes: string;
  isCurrent: boolean;
  statusInfo: SubscriptionStatusInfo;
  progressPercent: number;
}

export interface NetflixProfileSlotInfo {
  slot: number;
  occupant: EnrichedSubscription | null;
}

export interface EnrichedNetflixAccount {
  id: number;
  accountName: string;
  email: string;
  password: string;
  maxProfiles: number;
  renewalDate: string;
  monthlyCostFcfa: number;
  notes: string;
  statusInfo: SubscriptionStatusInfo;
  occupiedCount: number;
  freeCount: number;
  slots: NetflixProfileSlotInfo[];
}

export interface EnrichedClient {
  id: number;
  name: string;
  whatsapp: string;
  notes: string;
  createdAt: string;
  currentSubscription: EnrichedSubscription | null;
  totalSubscriptionsCount: number;
  totalPaidFcfa: number;
  subscriptionHistory: EnrichedSubscription[];
}

export interface FinancialSeriesPoint {
  key: string;
  label: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface DashboardPayload {
  today: string;
  settings: AppSettings;
  kpis: {
    totalRevenueFcfa: number;
    totalExpensesFcfa: number;
    netProfitFcfa: number;
    profitMarginPercent: number;
    unpaidReceivablesFcfa: number;
    totalClients: number;
    runningSubscriptionsCount: number;
    activeGreenCount: number;
    expiringSoonCount: number;
    expiring24hCount: number;
    expiring3dCount: number;
    expiring7dCount: number;
    expiredCount: number;
    unpaidCount: number;
    totalMasterAccounts: number;
    totalFreeProfileSlots: number;
    collectedTodayFcfa: number;
    collectedWeekFcfa: number;
    collectedMonthFcfa: number;
    dailyRevenueFcfa: number;
    dailyExpensesFcfa: number;
    dailyProfitFcfa: number;
    monthlyRevenueFcfa: number;
    monthlyExpensesFcfa: number;
    monthlyProfitFcfa: number;
    annualRevenueFcfa: number;
    annualExpensesFcfa: number;
    annualProfitFcfa: number;
  };
  monthlySeries: FinancialSeriesPoint[];
  dailySeries: FinancialSeriesPoint[];
  expenseByCategory: Array<{
    category: string;
    label: string;
    amountFcfa: number;
    percent: number;
  }>;
  netflixAccounts: EnrichedNetflixAccount[];
  clients: EnrichedClient[];
  currentSubscriptions: EnrichedSubscription[];
  alerts: {
    masterAccounts: EnrichedNetflixAccount[];
    expiring24h: EnrichedSubscription[];
    expiring3d: EnrichedSubscription[];
    expiring7d: EnrichedSubscription[];
    expired: EnrichedSubscription[];
    unpaid: EnrichedSubscription[];
    totalCount: number;
  };
  payments: Array<{
    id: number;
    clientId: number;
    clientName: string;
    clientWhatsapp: string;
    subscriptionId: number | null;
    amountFcfa: number;
    paymentDate: string;
    paymentMethod: string;
    reference: string;
    notes: string;
    planLabel: string;
    durationMonths: number;
    endDate: string;
    remainingToPayFcfa: number;
  }>;
  expenses: Array<{
    id: number;
    category: string;
    categoryLabel: string;
    description: string;
    amountFcfa: number;
    expenseDate: string;
    notes: string;
  }>;
  recentLogs: Array<{
    id: number;
    actionType: string;
    entityType: string;
    entityId: number | null;
    summary: string;
    createdAt: string;
  }>;
}

export async function getFullBusinessSnapshot(): Promise<DashboardPayload> {
  const today = getTodayDakar();
  const weekStart = getWeekStartDakar(today);
  const currentMonth = getMonthKey(today);
  const currentYear = getYearKey(today);

  const [
    settingsRows,
    accountRows,
    clientRows,
    subscriptionRows,
    paymentRows,
    expenseRows,
    logRows,
  ] = await Promise.all([
    db.select().from(appSettings).limit(1),
    db.select().from(netflixAccounts).orderBy(netflixAccounts.id),
    db.select().from(clients).orderBy(desc(clients.createdAt)),
    db.select().from(subscriptions).orderBy(desc(subscriptions.endDate)),
    db
      .select()
      .from(payments)
      .orderBy(desc(payments.paymentDate), desc(payments.id)),
    db
      .select()
      .from(expenses)
      .orderBy(desc(expenses.expenseDate), desc(expenses.id)),
    db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(50),
  ]);

  const settings: AppSettings = settingsRows[0] ?? {
    id: 1,
    businessName: "NETFLIX BUSINESS MANAGER",
    ownerName: "Gérant Dakar",
    currency: "FCFA",
    price1Month: 3000,
    price2Months: 5500,
    price3Months: 8000,
    price4Months: 10500,
    price5Months: 13000,
    price6Months: 15000,
    price12Months: 28000,
    whatsappTemplateExpiring:
      "Bonjour {nom}, votre abonnement Netflix arrive à expiration dans {jours} jour(s) (le {date_fin}). Souhaitez-vous renouveler dès maintenant ?",
    whatsappTemplateExpired:
      "Bonjour {nom}, votre abonnement Netflix a expiré le {date_fin}. Renouvelez dès maintenant pour réactiver votre accès !",
    whatsappTemplateUnpaid:
      "Bonjour {nom}, le règlement de {reste} FCFA pour votre abonnement Netflix est en attente. Merci !",
    seeded: true,
    updatedAt: new Date(),
  };

  const clientMap = new Map(clientRows.map((c) => [c.id, c]));
  const accountMap = new Map(accountRows.map((a) => [a.id, a]));

  // Enrich subscriptions
  const enrichedSubs: EnrichedSubscription[] = subscriptionRows.map((sub) => {
    const c = clientMap.get(sub.clientId);
    const acc = sub.netflixAccountId
      ? accountMap.get(sub.netflixAccountId)
      : undefined;
    const statusInfo = getSubscriptionStatus(sub.endDate, today);
    const remainingToPayFcfa = Math.max(0, sub.priceFcfa - sub.paidAmountFcfa);
    return {
      id: sub.id,
      clientId: sub.clientId,
      clientName: c?.name ?? "Client supprimé",
      clientWhatsapp: c?.whatsapp ?? "",
      netflixAccountId: sub.netflixAccountId ?? null,
      netflixAccountName: acc?.accountName ?? null,
      netflixEmail: acc?.email ?? null,
      netflixPassword: acc?.password ?? null,
      profileSlot: sub.profileSlot ?? null,
      profilePin: sub.profilePin ?? "",
      durationMonths: sub.durationMonths,
      startDate: sub.startDate,
      endDate: sub.endDate,
      priceFcfa: sub.priceFcfa,
      paidAmountFcfa: sub.paidAmountFcfa,
      remainingToPayFcfa,
      paymentStatus:
        remainingToPayFcfa === 0
          ? "paid"
          : sub.paidAmountFcfa > 0
            ? "partial"
            : "unpaid",
      kind: sub.kind,
      planLabel: sub.planLabel,
      notes: sub.notes,
      isCurrent: sub.isCurrent,
      statusInfo,
      progressPercent: getProgressPercent(sub.startDate, sub.endDate, today),
    };
  });

  const subById = new Map(enrichedSubs.map((s) => [s.id, s]));

  // Group subscriptions & payments by client
  const subsByClient = new Map<number, EnrichedSubscription[]>();
  for (const s of enrichedSubs) {
    const arr = subsByClient.get(s.clientId) ?? [];
    arr.push(s);
    subsByClient.set(s.clientId, arr);
  }

  const paidByClient = new Map<number, number>();
  for (const p of paymentRows) {
    paidByClient.set(
      p.clientId,
      (paidByClient.get(p.clientId) ?? 0) + p.amountFcfa
    );
  }

  const enrichedClients: EnrichedClient[] = clientRows.map((c) => {
    const history = (subsByClient.get(c.id) ?? []).sort((a, b) =>
      b.startDate.localeCompare(a.startDate)
    );
    const currentSubscription =
      history.find((s) => s.isCurrent) ?? history[0] ?? null;

    return {
      id: c.id,
      name: c.name,
      whatsapp: c.whatsapp,
      notes: c.notes,
      createdAt: c.createdAt.toISOString(),
      currentSubscription,
      totalSubscriptionsCount: history.length,
      totalPaidFcfa: paidByClient.get(c.id) ?? 0,
      subscriptionHistory: history,
    };
  });

  const currentSubscriptions = enrichedClients
    .map((c) => c.currentSubscription)
    .filter((s): s is EnrichedSubscription => s !== null)
    .sort((a, b) => {
      if (a.statusInfo.urgencyRank !== b.statusInfo.urgencyRank) {
        return a.statusInfo.urgencyRank - b.statusInfo.urgencyRank;
      }
      return a.statusInfo.daysRemaining - b.statusInfo.daysRemaining;
    });

  // Enrich Netflix master accounts & compute 5-profile slots
  const enrichedAccounts: EnrichedNetflixAccount[] = accountRows.map((acc) => {
    const maxP = Math.max(1, Math.min(10, acc.maxProfiles || 5));
    const assignedSubs = currentSubscriptions.filter(
      (s) => s.netflixAccountId === acc.id
    );

    const slots: NetflixProfileSlotInfo[] = [];
    let occupiedCount = 0;

    for (let slotNum = 1; slotNum <= maxP; slotNum++) {
      // Prefer non-expired occupant if multiple exist on same slot
      const candidates = assignedSubs.filter((s) => s.profileSlot === slotNum);
      const activeOcc =
        candidates.find((s) => s.statusInfo.category !== "expired") ??
        candidates[0] ??
        null;
      if (activeOcc) occupiedCount++;
      slots.push({ slot: slotNum, occupant: activeOcc });
    }

    return {
      id: acc.id,
      accountName: acc.accountName,
      email: acc.email,
      password: acc.password,
      maxProfiles: maxP,
      renewalDate: acc.renewalDate,
      monthlyCostFcfa: acc.monthlyCostFcfa,
      notes: acc.notes,
      statusInfo: getSubscriptionStatus(acc.renewalDate, today),
      occupiedCount,
      freeCount: Math.max(0, maxP - occupiedCount),
      slots,
    };
  });

  const totalFreeProfileSlots = enrichedAccounts.reduce(
    (sum, a) => sum + a.freeCount,
    0
  );

  // Master accounts expiring in <= 7 days or already expired
  const masterAccountsAlerts = enrichedAccounts
    .filter((a) => a.statusInfo.category !== "active")
    .sort((a, b) => a.statusInfo.daysRemaining - b.statusInfo.daysRemaining);

  // Alert buckets
  const expiring24h = currentSubscriptions.filter(
    (s) => s.statusInfo.status === "expiring_24h"
  );
  const expiring3d = currentSubscriptions.filter(
    (s) => s.statusInfo.status === "expiring_3d"
  );
  const expiring7d = currentSubscriptions.filter(
    (s) => s.statusInfo.status === "expiring_7d"
  );
  const expired = currentSubscriptions.filter(
    (s) => s.statusInfo.status === "expired"
  );
  const unpaid = currentSubscriptions.filter((s) => s.remainingToPayFcfa > 0);

  const activeGreenCount = currentSubscriptions.filter(
    (s) => s.statusInfo.status === "active"
  ).length;
  const expiringSoonCount =
    expiring24h.length + expiring3d.length + expiring7d.length;
  const runningSubscriptionsCount = activeGreenCount + expiringSoonCount;

  const alertSubIds = new Set<number>();
  for (const s of [
    ...expiring24h,
    ...expiring3d,
    ...expiring7d,
    ...expired,
    ...unpaid,
  ]) {
    alertSubIds.add(s.id);
  }

  let totalRevenueFcfa = 0;
  let collectedTodayFcfa = 0;
  let collectedWeekFcfa = 0;
  let collectedMonthFcfa = 0;
  let annualRevenueFcfa = 0;

  for (const p of paymentRows) {
    totalRevenueFcfa += p.amountFcfa;
    if (p.paymentDate === today) {
      collectedTodayFcfa += p.amountFcfa;
    }
    if (p.paymentDate >= weekStart && p.paymentDate <= today) {
      collectedWeekFcfa += p.amountFcfa;
    }
    if (getMonthKey(p.paymentDate) === currentMonth) {
      collectedMonthFcfa += p.amountFcfa;
    }
    if (getYearKey(p.paymentDate) === currentYear) {
      annualRevenueFcfa += p.amountFcfa;
    }
  }

  let totalExpensesFcfa = 0;
  let dailyExpensesFcfa = 0;
  let monthlyExpensesFcfa = 0;
  let annualExpensesFcfa = 0;
  const categoryTotals = new Map<string, number>();

  for (const e of expenseRows) {
    totalExpensesFcfa += e.amountFcfa;
    if (e.expenseDate === today) {
      dailyExpensesFcfa += e.amountFcfa;
    }
    if (getMonthKey(e.expenseDate) === currentMonth) {
      monthlyExpensesFcfa += e.amountFcfa;
    }
    if (getYearKey(e.expenseDate) === currentYear) {
      annualExpensesFcfa += e.amountFcfa;
    }
    categoryTotals.set(
      e.category,
      (categoryTotals.get(e.category) ?? 0) + e.amountFcfa
    );
  }

  const netProfitFcfa = totalRevenueFcfa - totalExpensesFcfa;
  const profitMarginPercent =
    totalRevenueFcfa > 0
      ? Math.round((netProfitFcfa / totalRevenueFcfa) * 1000) / 10
      : 0;

  const unpaidReceivablesFcfa = unpaid.reduce(
    (sum, s) => sum + s.remainingToPayFcfa,
    0
  );

  const monthKeys = getLastNMonthKeys(6, today);
  const monthlySeries: FinancialSeriesPoint[] = monthKeys.map((mk) => {
    const rev = paymentRows
      .filter((p) => getMonthKey(p.paymentDate) === mk)
      .reduce((acc, p) => acc + p.amountFcfa, 0);
    const exp = expenseRows
      .filter((e) => getMonthKey(e.expenseDate) === mk)
      .reduce((acc, e) => acc + e.amountFcfa, 0);
    return {
      key: mk,
      label: formatMonthLabelFr(mk),
      revenue: rev,
      expenses: exp,
      profit: rev - exp,
    };
  });

  const dailySeries: FinancialSeriesPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    const rev = paymentRows
      .filter((p) => p.paymentDate === d)
      .reduce((acc, p) => acc + p.amountFcfa, 0);
    const exp = expenseRows
      .filter((e) => e.expenseDate === d)
      .reduce((acc, e) => acc + e.amountFcfa, 0);
    dailySeries.push({
      key: d,
      label: formatDateFr(d).slice(0, 6),
      revenue: rev,
      expenses: exp,
      profit: rev - exp,
    });
  }

  const expenseByCategory = Array.from(categoryTotals.entries())
    .map(([category, amountFcfa]) => ({
      category,
      label: getExpenseCategoryMeta(category).label,
      amountFcfa,
      percent:
        totalExpensesFcfa > 0
          ? Math.round((amountFcfa / totalExpensesFcfa) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.amountFcfa - a.amountFcfa);

  const curSubByClientId = new Map(
    enrichedClients
      .filter((c) => c.currentSubscription)
      .map((c) => [c.id, c.currentSubscription!])
  );

  const enrichedPayments = paymentRows.map((p) => {
    const c = clientMap.get(p.clientId);
    const linkedSub =
      (p.subscriptionId ? subById.get(p.subscriptionId) : undefined) ??
      curSubByClientId.get(p.clientId);
    return {
      id: p.id,
      clientId: p.clientId,
      clientName: c?.name ?? "Client",
      clientWhatsapp: c?.whatsapp ?? "",
      subscriptionId: p.subscriptionId,
      amountFcfa: p.amountFcfa,
      paymentDate: p.paymentDate,
      paymentMethod: p.paymentMethod,
      reference: p.reference,
      notes: p.notes,
      planLabel: linkedSub?.planLabel ?? "Netflix Premium 4K",
      durationMonths: linkedSub?.durationMonths ?? 1,
      endDate: linkedSub?.endDate ?? "",
      remainingToPayFcfa: linkedSub?.remainingToPayFcfa ?? 0,
    };
  });

  const enrichedExpenses = expenseRows.map((e) => ({
    id: e.id,
    category: e.category,
    categoryLabel: getExpenseCategoryMeta(e.category).label,
    description: e.description,
    amountFcfa: e.amountFcfa,
    expenseDate: e.expenseDate,
    notes: e.notes,
  }));

  return {
    today,
    settings,
    kpis: {
      totalRevenueFcfa,
      totalExpensesFcfa,
      netProfitFcfa,
      profitMarginPercent,
      unpaidReceivablesFcfa,
      totalClients: enrichedClients.length,
      runningSubscriptionsCount,
      activeGreenCount,
      expiringSoonCount,
      expiring24hCount: expiring24h.length,
      expiring3dCount: expiring3d.length,
      expiring7dCount: expiring7d.length,
      expiredCount: expired.length,
      unpaidCount: unpaid.length,
      totalMasterAccounts: enrichedAccounts.length,
      totalFreeProfileSlots,
      collectedTodayFcfa,
      collectedWeekFcfa,
      collectedMonthFcfa,
      dailyRevenueFcfa: collectedTodayFcfa,
      dailyExpensesFcfa,
      dailyProfitFcfa: collectedTodayFcfa - dailyExpensesFcfa,
      monthlyRevenueFcfa: collectedMonthFcfa,
      monthlyExpensesFcfa,
      monthlyProfitFcfa: collectedMonthFcfa - monthlyExpensesFcfa,
      annualRevenueFcfa,
      annualExpensesFcfa,
      annualProfitFcfa: annualRevenueFcfa - annualExpensesFcfa,
    },
    monthlySeries,
    dailySeries,
    expenseByCategory,
    netflixAccounts: enrichedAccounts,
    clients: enrichedClients,
    currentSubscriptions,
    alerts: {
      masterAccounts: masterAccountsAlerts,
      expiring24h,
      expiring3d,
      expiring7d,
      expired,
      unpaid,
      totalCount: alertSubIds.size + masterAccountsAlerts.length,
    },
    payments: enrichedPayments,
    expenses: enrichedExpenses,
    recentLogs: logRows.map((l) => ({
      id: l.id,
      actionType: l.actionType,
      entityType: l.entityType,
      entityId: l.entityId,
      summary: l.summary,
      createdAt: l.createdAt.toISOString(),
    })),
  };
}
