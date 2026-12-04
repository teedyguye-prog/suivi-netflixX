import { NextRequest } from "next/server";
import { db, expenses, activityLogs } from "@/db";
import { requireApiAuth } from "@/lib/auth";
import { getFullBusinessSnapshot } from "@/lib/analytics";
import { getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const snapshot = await getFullBusinessSnapshot();
  return Response.json({ expenses: snapshot.expenses });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const category = String(body.category ?? "netflix_account").trim();
    const description = String(body.description ?? "").trim();
    const amountFcfa = Math.round(Number(body.amountFcfa ?? 0));
    const expenseDate = String(body.expenseDate ?? getTodayDakar()).slice(0, 10);
    const notes = String(body.notes ?? "").trim();

    if (!description) {
      return Response.json(
        { error: "La description de la dépense est requise." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amountFcfa) || amountFcfa <= 0) {
      return Response.json(
        { error: "Le montant doit être supérieur à 0 FCFA." },
        { status: 400 }
      );
    }

    const [expense] = await db
      .insert(expenses)
      .values({
        category,
        description,
        amountFcfa,
        expenseDate,
        notes,
      })
      .returning();

    await db.insert(activityLogs).values({
      actionType: "EXPENSE_CREATED",
      entityType: "expense",
      entityId: expense.id,
      summary: `Dépense ajoutée : ${description} (-${formatFCFA(amountFcfa)})`,
      metadata: { category, amountFcfa, expenseDate },
    });

    return Response.json({ expense }, { status: 201 });
  } catch (err) {
    console.error("Expenses POST error:", err);
    return Response.json(
      { error: "Erreur lors de l'ajout de la dépense." },
      { status: 500 }
    );
  }
}
