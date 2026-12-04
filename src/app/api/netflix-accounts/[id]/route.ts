export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { db, netflixAccounts, expenses, activityLogs } from "@/db";
import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const accId = Number(id);
    if (!Number.isInteger(accId) || accId <= 0) {
      return Response.json(
        { error: "Identifiant de compte invalide." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const today = getTodayDakar();

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(netflixAccounts)
        .where(eq(netflixAccounts.id, accId))
        .limit(1);

      if (!existing) return null;

      // Support 1-click "+1 month" master account renewal
      let nextRenewalDate =
        body.renewalDate !== undefined
          ? String(body.renewalDate).slice(0, 10)
          : existing.renewalDate;

      if (body.extendMonths) {
        const base =
          existing.renewalDate >= today ? existing.renewalDate : today;
        nextRenewalDate = addMonthsSafe(base, Number(body.extendMonths) || 1);
      }

      const nextCost =
        body.monthlyCostFcfa !== undefined
          ? Math.max(0, Math.round(Number(body.monthlyCostFcfa)))
          : existing.monthlyCostFcfa;

      const [acc] = await tx
        .update(netflixAccounts)
        .set({
          ...(body.accountName !== undefined
            ? { accountName: String(body.accountName).trim() }
            : {}),
          ...(body.email !== undefined
            ? { email: String(body.email).trim() }
            : {}),
          ...(body.password !== undefined
            ? { password: String(body.password).trim() }
            : {}),
          ...(body.maxProfiles !== undefined
            ? {
                maxProfiles: Math.max(
                  1,
                  Math.min(10, Math.round(Number(body.maxProfiles)))
                ),
              }
            : {}),
          renewalDate: nextRenewalDate,
          monthlyCostFcfa: nextCost,
          ...(body.notes !== undefined
            ? { notes: String(body.notes).trim() }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(netflixAccounts.id, accId))
        .returning();

      if (body.recordExpenseNow && nextCost > 0) {
        await tx.insert(expenses).values({
          category: "netflix_account",
          description: `Renouvellement compte maître ${acc.accountName} (${acc.email})`,
          amountFcfa: nextCost,
          expenseDate: today,
          notes: `Nouvelle échéance : ${nextRenewalDate}`,
        });
      }

      await tx.insert(activityLogs).values({
        actionType: "NETFLIX_ACCOUNT_UPDATED",
        entityType: "system",
        entityId: acc.id,
        summary: body.extendMonths
          ? `Compte maître renouvelé : ${acc.accountName} (échéance ${nextRenewalDate})${
              body.recordExpenseNow && nextCost > 0
                ? ` • -${formatFCFA(nextCost)}`
                : ""
            }`
          : `Compte maître modifié : ${acc.accountName}`,
      });

      return acc;
    });

    if (!updated) {
      return Response.json(
        { error: "Compte Netflix introuvable." },
        { status: 404 }
      );
    }

    return Response.json({ account: updated });
  } catch (err) {
    console.error("Netflix account PATCH error:", err);
    return Response.json(
      { error: "Erreur lors de la modification du compte." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const accId = Number(id);
    if (!Number.isInteger(accId) || accId <= 0) {
      return Response.json(
        { error: "Identifiant de compte invalide." },
        { status: 400 }
      );
    }

    const deleted = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(netflixAccounts)
        .where(eq(netflixAccounts.id, accId))
        .limit(1);
      if (!existing) return null;

      await tx.delete(netflixAccounts).where(eq(netflixAccounts.id, accId));

      await tx.insert(activityLogs).values({
        actionType: "NETFLIX_ACCOUNT_DELETED",
        entityType: "system",
        entityId: accId,
        summary: `Compte maître supprimé : ${existing.accountName}`,
      });

      return existing;
    });

    if (!deleted) {
      return Response.json(
        { error: "Compte Netflix introuvable." },
        { status: 404 }
      );
    }

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Netflix account DELETE error:", err);
    return Response.json(
      { error: "Erreur lors de la suppression." },
      { status: 500 }
    );
  }
}
