export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { db, clients, subscriptions, activityLogs } from "@/db";
import { eq, and } from "drizzle-orm";
import { requireApiAuth } from "@/lib/auth";
import { addMonthsSafe } from "@/lib/dates";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const clientId = Number(id);
    if (!Number.isInteger(clientId) || clientId <= 0) {
      return Response.json({ error: "Identifiant client invalide." }, { status: 400 });
    }

    const body = await req.json();
    const name = body.name !== undefined ? String(body.name).trim() : undefined;
    const whatsapp =
      body.whatsapp !== undefined ? String(body.whatsapp).trim() : undefined;
    const notes = body.notes !== undefined ? String(body.notes).trim() : undefined;

    if (name !== undefined && !name) {
      return Response.json({ error: "Le nom ne peut pas être vide." }, { status: 400 });
    }
    if (whatsapp !== undefined && !whatsapp) {
      return Response.json(
        { error: "Le numéro WhatsApp ne peut pas être vide." },
        { status: 400 }
      );
    }

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(clients)
        .where(eq(clients.id, clientId))
        .limit(1);

      if (!existing) return null;

      const [client] = await tx
        .update(clients)
        .set({
          ...(name !== undefined ? { name } : {}),
          ...(whatsapp !== undefined ? { whatsapp } : {}),
          ...(notes !== undefined ? { notes } : {}),
          updatedAt: new Date(),
        })
        .where(eq(clients.id, clientId))
        .returning();

      // Optionally update current subscription dates/duration/price if supplied
      if (
        body.durationMonths !== undefined ||
        body.startDate !== undefined ||
        body.priceFcfa !== undefined ||
        body.planLabel !== undefined
      ) {
        const [curSub] = await tx
          .select()
          .from(subscriptions)
          .where(
            and(
              eq(subscriptions.clientId, clientId),
              eq(subscriptions.isCurrent, true)
            )
          )
          .limit(1);

        if (curSub) {
          const nextDuration =
            body.durationMonths !== undefined
              ? Number(body.durationMonths)
              : curSub.durationMonths;
          const nextStart =
            body.startDate !== undefined
              ? String(body.startDate).slice(0, 10)
              : curSub.startDate;
          const nextPrice =
            body.priceFcfa !== undefined
              ? Math.max(0, Math.round(Number(body.priceFcfa)))
              : curSub.priceFcfa;
          const nextEnd = addMonthsSafe(nextStart, nextDuration);
          const nextStatus =
            curSub.paidAmountFcfa >= nextPrice
              ? "paid"
              : curSub.paidAmountFcfa > 0
                ? "partial"
                : "unpaid";

          await tx
            .update(subscriptions)
            .set({
              durationMonths: nextDuration,
              startDate: nextStart,
              endDate: nextEnd,
              priceFcfa: nextPrice,
              paymentStatus: nextStatus,
              ...(body.planLabel !== undefined
                ? { planLabel: String(body.planLabel).trim() }
                : {}),
              updatedAt: new Date(),
            })
            .where(eq(subscriptions.id, curSub.id));
        }
      }

      await tx.insert(activityLogs).values({
        actionType: "CLIENT_UPDATED",
        entityType: "client",
        entityId: client.id,
        summary: `Fiche client modifiée : ${client.name}`,
      });

      return client;
    });

    if (!updated) {
      return Response.json({ error: "Client introuvable." }, { status: 404 });
    }

    return Response.json({ client: updated });
  } catch (err) {
    console.error("Client PATCH error:", err);
    return Response.json(
      { error: "Erreur lors de la modification." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const clientId = Number(id);
    if (!Number.isInteger(clientId) || clientId <= 0) {
      return Response.json({ error: "Identifiant client invalide." }, { status: 400 });
    }

    const deleted = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(clients)
        .where(eq(clients.id, clientId))
        .limit(1);

      if (!existing) return null;

      await tx.delete(clients).where(eq(clients.id, clientId));

      await tx.insert(activityLogs).values({
        actionType: "CLIENT_DELETED",
        entityType: "client",
        entityId: clientId,
        summary: `Client supprimé : ${existing.name}`,
      });

      return existing;
    });

    if (!deleted) {
      return Response.json({ error: "Client introuvable." }, { status: 404 });
    }

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Client DELETE error:", err);
    return Response.json(
      { error: "Erreur lors de la suppression." },
      { status: 500 }
    );
  }
}
