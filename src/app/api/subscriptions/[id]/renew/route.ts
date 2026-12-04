export const dynamic = "force-dynamic";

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
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const subId = Number(id);
    if (!Number.isInteger(subId) || subId <= 0) {
      return Response.json(
        { error: "Identifiant d'abonnement invalide." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const today = getTodayDakar();

    const result = await db.transaction(async (tx) => {
      const [prevSub] = await tx
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, subId))
        .limit(1);

      if (!prevSub) return null;

      const [client] = await tx
        .select()
        .from(clients)
        .where(eq(clients.id, prevSub.clientId))
        .limit(1);

      const durationMonths = Number(
        body.durationMonths ?? prevSub.durationMonths ?? 1
      );
      if (![1, 2, 3, 4, 5].includes(durationMonths)) {
        throw new Error("INVALID_DURATION");
      }

      // Smart default: if active, extend from prevSub.endDate; if expired, start today
      const defaultStart =
        prevSub.endDate >= today ? prevSub.endDate : today;
      const startDate = String(body.startDate ?? defaultStart).slice(0, 10);
      const endDate = addMonthsSafe(startDate, durationMonths);

      const priceFcfa = Math.max(
        0,
        Math.round(Number(body.priceFcfa ?? prevSub.priceFcfa))
      );
      const amountPaidNow = Math.max(
        0,
        Math.round(
          Number(
            body.amountPaidNow !== undefined ? body.amountPaidNow : priceFcfa
          )
        )
      );
      const paymentMethod = String(body.paymentMethod ?? "Wave").trim();
      const paymentDate = String(body.paymentDate ?? today).slice(0, 10);
      const planLabel = String(
        body.planLabel ?? prevSub.planLabel ?? "Netflix Premium 4K"
      ).trim();

      const paymentStatus =
        amountPaidNow >= priceFcfa && priceFcfa > 0
          ? "paid"
          : amountPaidNow > 0
            ? "partial"
            : priceFcfa === 0
              ? "paid"
              : "unpaid";

      // Mark previous subscriptions for this client as not current
      await tx
        .update(subscriptions)
        .set({ isCurrent: false, updatedAt: new Date() })
        .where(eq(subscriptions.clientId, prevSub.clientId));

      // Create new renewal subscription (never creates duplicate expenses!)
      const [newSub] = await tx
        .insert(subscriptions)
        .values({
          clientId: prevSub.clientId,
          durationMonths,
          startDate,
          endDate,
          priceFcfa,
          paidAmountFcfa: amountPaidNow,
          paymentStatus,
          kind: "renewal",
          planLabel,
          notes: String(body.notes ?? "").trim(),
          isCurrent: true,
        })
        .returning();

      if (amountPaidNow > 0) {
        await tx.insert(payments).values({
          clientId: prevSub.clientId,
          subscriptionId: newSub.id,
          amountFcfa: amountPaidNow,
          paymentDate,
          paymentMethod,
          reference: `REN-${newSub.id}`,
          notes: `Renouvellement ${durationMonths} mois`,
        });
      }

      await tx.insert(activityLogs).values({
        actionType: "SUBSCRIPTION_RENEWED",
        entityType: "subscription",
        entityId: newSub.id,
        summary: `Renouvellement ${durationMonths} mois pour ${
          client?.name ?? "Client"
        } (${
          amountPaidNow > 0
            ? `+${formatFCFA(amountPaidNow)}`
            : "paiement en attente"
        })`,
        metadata: {
          clientId: prevSub.clientId,
          previousSubscriptionId: prevSub.id,
          newSubscriptionId: newSub.id,
          durationMonths,
          priceFcfa,
          amountPaidNow,
        },
      });

      return newSub;
    });

    if (!result) {
      return Response.json(
        { error: "Abonnement introuvable." },
        { status: 404 }
      );
    }

    return Response.json({ subscription: result }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_DURATION") {
      return Response.json(
        { error: "Durée invalide (1 à 5 mois)." },
        { status: 400 }
      );
    }
    console.error("Renew error:", err);
    return Response.json(
      { error: "Erreur lors du renouvellement." },
      { status: 500 }
    );
  }
}
