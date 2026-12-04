export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { db, expenses, activityLogs } from "@/db";
import { eq } from "drizzle-orm";
import { requireApiAuth } from "@/lib/auth";
import { formatFCFA } from "@/lib/format";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const expenseId = Number(id);
    if (!Number.isInteger(expenseId) || expenseId <= 0) {
      return Response.json({ error: "Identifiant invalide." }, { status: 400 });
    }

    const body = await req.json();
    const category =
      body.category !== undefined ? String(body.category).trim() : undefined;
    const description =
      body.description !== undefined
        ? String(body.description).trim()
        : undefined;
    const amountFcfa =
      body.amountFcfa !== undefined
        ? Math.round(Number(body.amountFcfa))
        : undefined;
    const expenseDate =
      body.expenseDate !== undefined
        ? String(body.expenseDate).slice(0, 10)
        : undefined;
    const notes =
      body.notes !== undefined ? String(body.notes).trim() : undefined;

    if (description !== undefined && !description) {
      return Response.json(
        { error: "La description ne peut pas être vide." },
        { status: 400 }
      );
    }
    if (amountFcfa !== undefined && (!Number.isFinite(amountFcfa) || amountFcfa <= 0)) {
      return Response.json(
        { error: "Le montant doit être supérieur à 0 FCFA." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(expenses)
      .set({
        ...(category !== undefined ? { category } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(amountFcfa !== undefined ? { amountFcfa } : {}),
        ...(expenseDate !== undefined ? { expenseDate } : {}),
        ...(notes !== undefined ? { notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(expenses.id, expenseId))
      .returning();

    if (!updated) {
      return Response.json({ error: "Dépense introuvable." }, { status: 404 });
    }

    await db.insert(activityLogs).values({
      actionType: "EXPENSE_UPDATED",
      entityType: "expense",
      entityId: updated.id,
      summary: `Dépense modifiée : ${updated.description} (${formatFCFA(
        updated.amountFcfa
      )})`,
    });

    return Response.json({ expense: updated });
  } catch (err) {
    console.error("Expense PATCH error:", err);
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
    const expenseId = Number(id);
    if (!Number.isInteger(expenseId) || expenseId <= 0) {
      return Response.json({ error: "Identifiant invalide." }, { status: 400 });
    }

    const [deleted] = await db
      .delete(expenses)
      .where(eq(expenses.id, expenseId))
      .returning();

    if (!deleted) {
      return Response.json({ error: "Dépense introuvable." }, { status: 404 });
    }

    await db.insert(activityLogs).values({
      actionType: "EXPENSE_DELETED",
      entityType: "expense",
      entityId: expenseId,
      summary: `Dépense supprimée : ${deleted.description} (${formatFCFA(
        deleted.amountFcfa
      )})`,
    });

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Expense DELETE error:", err);
    return Response.json(
      { error: "Erreur lors de la suppression." },
      { status: 500 }
    );
  }
}
