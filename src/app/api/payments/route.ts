import { NextRequest } from "next/server";
import {
  db,
  clients,
  subscriptions,
  payments,
  activityLogs,
} from "@/db";
import { eq } from "drizzle-orm";
import { requireApiAuth } from "@/lib/auth";
import { getFullBusinessSnapshot } from "@/lib/analytics";
import { getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const snapshot = await getFullBusinessSnapshot();
  return Response.json({ payments: snapshot.payments });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const clientId = Number(body.clientId);
    const subscriptionId = body.subscriptionId
      ? Number(body.subscriptionId)
      : null;
    const amountFcfa = Math.round(Number(body.amountFcfa ?? 0));
    const paymentDate = String(body.paymentDate ?? getTodayDakar()).slice(0, 10);
    const paymentMethod = String(body.paymentMethod ?? "Wave").trim();
    const reference = String(body.reference ?? "").trim();
    const notes = String(body.notes ?? "").trim();

    if (!Number.isInteger(clientId) || clientId <= 0) {
      return Response.json({ error: "Client requis." }, { status: 400 });
    }
    if (!Number.isFinite(amountFcfa) || amountFcfa <= 0) {
      return Response.json(
        { error: "Le montant doit être supérieur à 0 FCFA." },
        { status: 400 }
      );
    }

    const result = await db.transaction(async (tx) => {
      const [client] = await tx
        .select()
        .from(clients)
        .where(eq(clients.id, clientId))
        .limit(1);

      if (!client) return null;

      const [payment] = await tx
        .insert(payments)
        .values({
          clientId,
          subscriptionId,
          amountFcfa,
          paymentDate,
          paymentMethod,
          reference,
          notes,
        })
        .returning();

      if (subscriptionId) {
        const [sub] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, subscriptionId))
          .limit(1);

        if (sub) {
          const newPaid = sub.paidAmountFcfa + amountFcfa;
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
        actionType: "PAYMENT_RECORDED",
        entityType: "payment",
        entityId: payment.id,
        summary: `Paiement reçu de ${client.name} : +${formatFCFA(
          amountFcfa
        )} (${paymentMethod})`,
        metadata: {
          clientId,
          subscriptionId,
          amountFcfa,
          paymentMethod,
        },
      });

      return payment;
    });

    if (!result) {
      return Response.json({ error: "Client introuvable." }, { status: 404 });
    }

    return Response.json({ payment: result }, { status: 201 });
  } catch (err) {
    console.error("Payments POST error:", err);
    return Response.json(
      { error: "Erreur lors de l'enregistrement du paiement." },
      { status: 500 }
    );
  }
}
