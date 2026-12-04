export const dynamic = "force-dynamic";

import {
  db,
  netflixAccounts,
  clients,
  subscriptions,
  payments,
  expenses,
  activityLogs,
} from "@/db";
import { sql } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";

export async function POST() {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    await db.transaction(async (tx) => {
      await tx.delete(payments);
      await tx.delete(subscriptions);
      await tx.delete(clients);
      await tx.delete(netflixAccounts);
      await tx.delete(expenses);
      await tx.delete(activityLogs);

      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('netflix_accounts', 'id'), 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('clients', 'id'), 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('subscriptions', 'id'), 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('payments', 'id'), 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('expenses', 'id'), 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('activity_logs', 'id'), 1, false)`
      );

      await tx.insert(activityLogs).values({
        actionType: "SYSTEM_RESET",
        entityType: "system",
        summary:
          "Base remise à zéro — prête pour l'ajout de vos propres clients et opérations",
      });
    });

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Database reset error:", err);
    return Response.json(
      { error: "Erreur lors de la remise à zéro des données." },
      { status: 500 }
    );
  }
}
