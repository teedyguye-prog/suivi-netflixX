import {
  db,
  appSettings,
  netflixAccounts,
  clients,
  subscriptions,
  payments,
  expenses,
  activityLogs,
} from "@/db";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { getTodayDakar } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [
    settingsRows,
    accountRows,
    clientRows,
    subRows,
    paymentRows,
    expenseRows,
  ] = await Promise.all([
    db.select().from(appSettings),
    db.select().from(netflixAccounts),
    db.select().from(clients),
    db.select().from(subscriptions),
    db.select().from(payments),
    db.select().from(expenses),
  ]);

  await db.insert(activityLogs).values({
    actionType: "BACKUP_EXPORTED",
    entityType: "system",
    summary: `Sauvegarde JSON exportée (${clientRows.length} clients, ${accountRows.length} comptes maîtres)`,
  });

  const backup = {
    app: "NETFLIX BUSINESS MANAGER",
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      appSettings: settingsRows,
      netflixAccounts: accountRows,
      clients: clientRows,
      subscriptions: subRows,
      payments: paymentRows,
      expenses: expenseRows,
    },
  };

  const fileName = `netflix-business-backup-${getTodayDakar()}.json`;

  return new Response(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
