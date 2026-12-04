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
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

function isValidIsoDate(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseReady();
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

      const durationMonths = Math.round(
        Number(body.durationMonths ?? prevSub.durationMonths ?? 1)
      );
      if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 24) {
        throw new Error("INVALID_DURATION");
      }

      const defaultStart = prevSub.endDate >= today ? prevSub.endDate : today;
      const startDate = String(body.startDate ?? defaultStart).slice(0, 10);
      const endDate = isValidIsoDate(body.endDate)
        ? body.endDate.trim()
        : addMonthsSafe(startDate, durationMonths);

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

      const netflixAccountId =
        body.netflixAccountId === undefined
          ? prevSub.netflixAccountId
          : body.netflixAccountId && Number(body.netflixAccountId) > 0
            ? Number(body.netflixAccountId)
            : null;
      const profileSlot =
        body.profileSlot === undefined
          ? prevSub.profileSlot
          : body.profileSlot && Number(body.profileSlot) > 0
            ? Number(body.profileSlot)
            : null;
      const profilePin =
        body.profilePin !== undefined
          ? String(body.profilePin).trim()
          : prevSub.profilePin;

      const paymentStatus =
        amountPaidNow >= priceFcfa && priceFcfa > 0
          ? "paid"
          : amountPaidNow > 0
            ? "partial"
            : priceFcfa === 0
              ? "paid"
              : "unpaid";

      await tx
        .update(subscriptions)
        .set({ isCurrent: false, updatedAt: new Date() })
        .where(eq(subscriptions.clientId, prevSub.clientId));

      const [newSub] = await tx
        .insert(subscriptions)
        .values({
          clientId: prevSub.clientId,
          netflixAccountId,
          profileSlot,
          profilePin,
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
        { error: "La durée doit être comprise entre 1 et 24 mois." },
        { status: 400 }
      );
    }
    console.error("Renew subscription error:", err);
    return Response.json(
      { error: "Erreur lors du renouvellement." },
      { status: 500 }
    );
  }
}
