export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { db, payments, subscriptions, activityLogs } from "@/db";
import { eq } from "drizzle-orm";
import { requireApiAuth } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const paymentId = Number(id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return Response.json({ error: "Identifiant invalide." }, { status: 400 });
    }

    const deleted = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(payments)
        .where(eq(payments.id, paymentId))
        .limit(1);

      if (!existing) return null;

      await tx.delete(payments).where(eq(payments.id, paymentId));

      if (existing.subscriptionId) {
        const [sub] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, existing.subscriptionId))
          .limit(1);

        if (sub) {
          const newPaid = Math.max(0, sub.paidAmountFcfa - existing.amountFcfa);
          const nextStatus =
            newPaid >= sub.priceFcfa
              ? "paid"
              : newPaid > 0
                ? "partial"
                : "unpaid";

          await tx
            .update(subscriptions)
            .set({
              paidAmountFcfa: newPaid,
              paymentStatus: nextStatus,
              updatedAt: new Date(),
            })
            .where(eq(subscriptions.id, sub.id));
        }
      }

      await tx.insert(activityLogs).values({
        actionType: "PAYMENT_DELETED",
        entityType: "payment",
        entityId: paymentId,
        summary: `Paiement annulé (-${formatFCFA(existing.amountFcfa)})`,
      });

      return existing;
    });

    if (!deleted) {
      return Response.json({ error: "Paiement introuvable." }, { status: 404 });
    }

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Payment DELETE error:", err);
    return Response.json({ error: "Erreur suppression." }, { status: 500 });
  }
}
