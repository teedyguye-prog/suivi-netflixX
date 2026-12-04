export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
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
import { sql } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { getTodayDakar } from "@/lib/dates";

export async function POST(req: NextRequest) {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const data = body?.data;

    if (
      !data ||
      !Array.isArray(data.clients) ||
      !Array.isArray(data.subscriptions) ||
      !Array.isArray(data.payments) ||
      !Array.isArray(data.expenses)
    ) {
      return Response.json(
        { error: "Format de fichier de sauvegarde invalide." },
        { status: 400 }
      );
    }

    const today = getTodayDakar();

    await db.transaction(async (tx) => {
      await tx.delete(payments);
      await tx.delete(subscriptions);
      await tx.delete(clients);
      await tx.delete(netflixAccounts);
      await tx.delete(expenses);

      if (Array.isArray(data.appSettings) && data.appSettings.length > 0) {
        await tx.delete(appSettings);
        const s = data.appSettings[0];
        await tx.insert(appSettings).values({
          businessName: s.businessName ?? "NETFLIX BUSINESS MANAGER",
          ownerName: s.ownerName ?? "Gérant Dakar",
          currency: s.currency ?? "FCFA",
          price1Month: Number(s.price1Month ?? 3000),
          price2Months: Number(s.price2Months ?? 5500),
          price3Months: Number(s.price3Months ?? 8000),
          price4Months: Number(s.price4Months ?? 10500),
          price5Months: Number(s.price5Months ?? 13000),
          price6Months: Number(s.price6Months ?? 15000),
          price12Months: Number(s.price12Months ?? 28000),
          whatsappTemplateExpiring:
            s.whatsappTemplateExpiring ??
            "Bonjour {nom}, votre abonnement Netflix arrive à expiration dans {jours} jour(s).",
          whatsappTemplateExpired:
            s.whatsappTemplateExpired ??
            "Bonjour {nom}, votre abonnement Netflix a expiré le {date_fin}.",
          whatsappTemplateUnpaid:
            s.whatsappTemplateUnpaid ??
            "Bonjour {nom}, le paiement de {reste} FCFA est en attente.",
          seeded: true,
        });
      }

      if (Array.isArray(data.netflixAccounts) && data.netflixAccounts.length > 0) {
        await tx.insert(netflixAccounts).values(
          data.netflixAccounts.map((a: Record<string, unknown>) => ({
            id: Number(a.id),
            accountName: String(a.accountName ?? "Compte Netflix"),
            email: String(a.email ?? ""),
            password: String(a.password ?? ""),
            maxProfiles: Number(a.maxProfiles ?? 5),
            renewalDate: String(a.renewalDate ?? today).slice(0, 10),
            monthlyCostFcfa: Number(a.monthlyCostFcfa ?? 0),
            notes: String(a.notes ?? ""),
            createdAt: a.createdAt ? new Date(String(a.createdAt)) : new Date(),
            updatedAt: a.updatedAt ? new Date(String(a.updatedAt)) : new Date(),
          }))
        );
      }

      if (data.clients.length > 0) {
        await tx.insert(clients).values(
          data.clients.map((c: Record<string, unknown>) => ({
            id: Number(c.id),
            name: String(c.name ?? ""),
            whatsapp: String(c.whatsapp ?? ""),
            notes: String(c.notes ?? ""),
            createdAt: c.createdAt ? new Date(String(c.createdAt)) : new Date(),
            updatedAt: c.updatedAt ? new Date(String(c.updatedAt)) : new Date(),
          }))
        );
      }

      if (data.subscriptions.length > 0) {
        await tx.insert(subscriptions).values(
          data.subscriptions.map((s: Record<string, unknown>) => ({
            id: Number(s.id),
            clientId: Number(s.clientId),
            netflixAccountId: s.netflixAccountId
              ? Number(s.netflixAccountId)
              : null,
            profileSlot: s.profileSlot ? Number(s.profileSlot) : null,
            profilePin: String(s.profilePin ?? ""),
            durationMonths: Number(s.durationMonths ?? 1),
            startDate: String(s.startDate).slice(0, 10),
            endDate: String(s.endDate).slice(0, 10),
            priceFcfa: Number(s.priceFcfa ?? 0),
            paidAmountFcfa: Number(s.paidAmountFcfa ?? 0),
            paymentStatus: String(s.paymentStatus ?? "paid"),
            kind: String(s.kind ?? "initial"),
            planLabel: String(s.planLabel ?? "Netflix Premium 4K"),
            notes: String(s.notes ?? ""),
            isCurrent: Boolean(s.isCurrent),
            createdAt: s.createdAt ? new Date(String(s.createdAt)) : new Date(),
            updatedAt: s.updatedAt ? new Date(String(s.updatedAt)) : new Date(),
          }))
        );
      }

      if (data.payments.length > 0) {
        await tx.insert(payments).values(
          data.payments.map((p: Record<string, unknown>) => ({
            id: Number(p.id),
            clientId: Number(p.clientId),
            subscriptionId: p.subscriptionId ? Number(p.subscriptionId) : null,
            amountFcfa: Number(p.amountFcfa ?? 0),
            paymentDate: String(p.paymentDate).slice(0, 10),
            paymentMethod: String(p.paymentMethod ?? "Wave"),
            reference: String(p.reference ?? ""),
            notes: String(p.notes ?? ""),
            createdAt: p.createdAt ? new Date(String(p.createdAt)) : new Date(),
          }))
        );
      }

      if (data.expenses.length > 0) {
        await tx.insert(expenses).values(
          data.expenses.map((e: Record<string, unknown>) => ({
            id: Number(e.id),
            category: String(e.category ?? "other"),
            description: String(e.description ?? ""),
            amountFcfa: Number(e.amountFcfa ?? 0),
            expenseDate: String(e.expenseDate).slice(0, 10),
            relatedSubscriptionId: e.relatedSubscriptionId
              ? Number(e.relatedSubscriptionId)
              : null,
            notes: String(e.notes ?? ""),
            createdAt: e.createdAt ? new Date(String(e.createdAt)) : new Date(),
            updatedAt: e.updatedAt ? new Date(String(e.updatedAt)) : new Date(),
          }))
        );
      }

      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('netflix_accounts', 'id'), COALESCE((SELECT MAX(id) FROM netflix_accounts), 0) + 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('clients', 'id'), COALESCE((SELECT MAX(id) FROM clients), 0) + 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('subscriptions', 'id'), COALESCE((SELECT MAX(id) FROM subscriptions), 0) + 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('payments', 'id'), COALESCE((SELECT MAX(id) FROM payments), 0) + 1, false)`
      );
      await tx.execute(
        sql`SELECT setval(pg_get_serial_sequence('expenses', 'id'), COALESCE((SELECT MAX(id) FROM expenses), 0) + 1, false)`
      );

      await tx.insert(activityLogs).values({
        actionType: "BACKUP_RESTORED",
        entityType: "system",
        summary: `Restauration réussie (${data.clients.length} clients, ${data.payments.length} recettes, ${data.expenses.length} dépenses)`,
      });
    });

    return Response.json({
      ok: true,
      restored: {
        clients: data.clients.length,
        subscriptions: data.subscriptions.length,
        payments: data.payments.length,
        expenses: data.expenses.length,
      },
    });
  } catch (err) {
    console.error("Restore error:", err);
    return Response.json(
      { error: "Erreur lors de la restauration de la sauvegarde." },
      { status: 500 }
    );
  }
}
