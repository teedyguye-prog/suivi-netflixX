import { NextRequest } from "next/server";
import {
  db,
  clients,
  subscriptions,
  payments,
  activityLogs,
} from "@/db";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { getFullBusinessSnapshot } from "@/lib/analytics";
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

export const dynamic = "force-dynamic";

function isValidIsoDate(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

export async function GET() {
  try {
    await ensureDatabaseReady();
    const { errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const snapshot = await getFullBusinessSnapshot();
    return Response.json({ clients: snapshot.clients });
  } catch (err) {
    console.error("Clients GET error:", err);
    return Response.json({ error: "Erreur serveur." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const { errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const whatsapp = String(body.whatsapp ?? "").trim();
    const notes = String(body.notes ?? "").trim();
    const durationMonths = Math.round(Number(body.durationMonths ?? 1));
    const startDate = String(body.startDate ?? getTodayDakar()).slice(0, 10);
    const priceFcfa = Math.max(0, Math.round(Number(body.priceFcfa ?? 0)));
    const amountPaidNow = Math.max(
      0,
      Math.round(
        Number(
          body.amountPaidNow !== undefined ? body.amountPaidNow : priceFcfa
        )
      )
    );
    const paymentMethod = String(body.paymentMethod ?? "Wave").trim();
    const paymentDate = String(body.paymentDate ?? startDate).slice(0, 10);
    const planLabel = String(body.planLabel ?? "Netflix Premium 4K").trim();

    const netflixAccountId =
      body.netflixAccountId && Number(body.netflixAccountId) > 0
        ? Number(body.netflixAccountId)
        : null;
    const profileSlot =
      body.profileSlot && Number(body.profileSlot) > 0
        ? Number(body.profileSlot)
        : null;
    const profilePin = String(body.profilePin ?? "").trim();

    if (!name || !whatsapp) {
      return Response.json(
        { error: "Le nom et le numéro WhatsApp sont obligatoires." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(durationMonths) || durationMonths < 1 || durationMonths > 24) {
      return Response.json(
        { error: "La durée doit être comprise entre 1 et 24 mois." },
        { status: 400 }
      );
    }

    const endDate = isValidIsoDate(body.endDate)
      ? body.endDate.trim()
      : addMonthsSafe(startDate, durationMonths);

    const paidAmountFcfa = Math.min(
      amountPaidNow,
      priceFcfa > 0 ? Math.max(priceFcfa, amountPaidNow) : amountPaidNow
    );
    const paymentStatus =
      paidAmountFcfa >= priceFcfa && priceFcfa > 0
        ? "paid"
        : paidAmountFcfa > 0
          ? "partial"
          : priceFcfa === 0
            ? "paid"
            : "unpaid";

    const result = await db.transaction(async (tx) => {
      const [client] = await tx
        .insert(clients)
        .values({
          name,
          whatsapp,
          notes,
        })
        .returning();

      const [subscription] = await tx
        .insert(subscriptions)
        .values({
          clientId: client.id,
          netflixAccountId,
          profileSlot,
          profilePin,
          durationMonths,
          startDate,
          endDate,
          priceFcfa,
          paidAmountFcfa,
          paymentStatus,
          kind: "initial",
          planLabel,
          notes,
          isCurrent: true,
        })
        .returning();

      if (paidAmountFcfa > 0) {
        await tx.insert(payments).values({
          clientId: client.id,
          subscriptionId: subscription.id,
          amountFcfa: paidAmountFcfa,
          paymentDate,
          paymentMethod,
          reference: `SUB-${subscription.id}`,
          notes: `Paiement abonnement ${durationMonths} mois`,
        });
      }

      await tx.insert(activityLogs).values({
        actionType: "CLIENT_CREATED",
        entityType: "client",
        entityId: client.id,
        summary: `Nouveau client : ${name} (${durationMonths} mois • ${
          paidAmountFcfa > 0
            ? `${formatFCFA(paidAmountFcfa)} encaissés`
            : "paiement en attente"
        })`,
        metadata: {
          clientId: client.id,
          subscriptionId: subscription.id,
          durationMonths,
          priceFcfa,
          paidAmountFcfa,
        },
      });

      return { client, subscription };
    });

    return Response.json(result, { status: 201 });
  } catch (err) {
    console.error("Clients POST error:", err);
    return Response.json(
      { error: "Erreur lors de l'ajout du client." },
      { status: 500 }
    );
  }
}
