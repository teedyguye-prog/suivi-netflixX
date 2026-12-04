export const dynamic = "force-dynamic";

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
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

interface ImportRowInput {
  name?: string;
  whatsapp?: string;
  durationMonths?: number;
  startDate?: string;
  endDate?: string;
  priceFcfa?: number;
  paidAmountFcfa?: number;
  paymentMethod?: string;
  planLabel?: string;
  notes?: string;
}

function isValidIsoDate(val: string | undefined): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const { errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const rows: ImportRowInput[] = Array.isArray(body?.rows) ? body.rows : [];

    if (rows.length === 0) {
      return Response.json(
        { error: "Aucune ligne valide à importer." },
        { status: 400 }
      );
    }

    if (rows.length > 500) {
      return Response.json(
        { error: "Maximum 500 clients par import." },
        { status: 400 }
      );
    }

    const today = getTodayDakar();

    const imported = await db.transaction(async (tx) => {
      let createdCount = 0;
      let totalPaid = 0;

      for (const raw of rows) {
        const name = String(raw.name ?? "").trim();
        const whatsapp = String(raw.whatsapp ?? "").trim();
        if (!name || !whatsapp) continue;

        const durationMonths = Math.max(
          1,
          Math.min(24, Math.round(Number(raw.durationMonths ?? 1)) || 1)
        );
        const startDate = isValidIsoDate(raw.startDate) ? raw.startDate : today;
        const endDate = isValidIsoDate(raw.endDate)
          ? raw.endDate
          : addMonthsSafe(startDate, durationMonths);

        const priceFcfa = Math.max(0, Math.round(Number(raw.priceFcfa ?? 3000)));
        const paidAmountFcfa = Math.max(
          0,
          Math.round(
            Number(
              raw.paidAmountFcfa !== undefined ? raw.paidAmountFcfa : priceFcfa
            )
          )
        );
        const paymentStatus =
          paidAmountFcfa >= priceFcfa && priceFcfa > 0
            ? "paid"
            : paidAmountFcfa > 0
              ? "partial"
              : priceFcfa === 0
                ? "paid"
                : "unpaid";

        const paymentMethod = String(raw.paymentMethod ?? "Wave").trim() || "Wave";
        const planLabel =
          String(raw.planLabel ?? "").trim() || "Netflix Premium 4K";
        const notes = String(raw.notes ?? "").trim();

        const [client] = await tx
          .insert(clients)
          .values({ name, whatsapp, notes })
          .returning();

        const [sub] = await tx
          .insert(subscriptions)
          .values({
            clientId: client.id,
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
            subscriptionId: sub.id,
            amountFcfa: paidAmountFcfa,
            paymentDate: startDate,
            paymentMethod,
            reference: `IMP-${sub.id}`,
            notes: "Import groupé",
          });
          totalPaid += paidAmountFcfa;
        }

        createdCount++;
      }

      if (createdCount > 0) {
        await tx.insert(activityLogs).values({
          actionType: "CLIENTS_IMPORTED",
          entityType: "client",
          summary: `Import rapide : ${createdCount} client(s) ajouté(s)${
            totalPaid > 0 ? ` (+${formatFCFA(totalPaid)})` : ""
          }`,
        });
      }

      return { createdCount, totalPaid };
    });

    if (imported.createdCount === 0) {
      return Response.json(
        { error: "Aucun client valide trouvé (nom et WhatsApp requis)." },
        { status: 400 }
      );
    }

    return Response.json({ ok: true, ...imported }, { status: 201 });
  } catch (err) {
    console.error("Bulk import error:", err);
    return Response.json(
      { error: "Erreur lors de l'importation des clients." },
      { status: 500 }
    );
  }
}
