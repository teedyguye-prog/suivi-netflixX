export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { db, netflixAccounts, expenses, activityLogs } from "@/db";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { getFullBusinessSnapshot } from "@/lib/analytics";
import { addMonthsSafe, getTodayDakar } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const { errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const snapshot = await getFullBusinessSnapshot();
    return Response.json({ netflixAccounts: snapshot.netflixAccounts });
  } catch (err) {
    console.error("Netflix accounts GET error:", err);
    return Response.json({ error: "Erreur serveur." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const { errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const today = getTodayDakar();

    const accountName = String(body.accountName ?? "").trim();
    const email = String(body.email ?? "").trim();
    const password = String(body.password ?? "").trim();
    const maxProfiles = Math.max(
      1,
      Math.min(10, Math.round(Number(body.maxProfiles ?? 5)))
    );
    const renewalDate = String(
      body.renewalDate || addMonthsSafe(today, 1)
    ).slice(0, 10);
    const monthlyCostFcfa = Math.max(
      0,
      Math.round(Number(body.monthlyCostFcfa ?? 0))
    );
    const notes = String(body.notes ?? "").trim();
    const recordExpenseNow = Boolean(body.recordExpenseNow);

    if (!accountName || !email) {
      return Response.json(
        { error: "Le nom du compte et l'email Netflix sont obligatoires." },
        { status: 400 }
      );
    }

    const created = await db.transaction(async (tx) => {
      const [acc] = await tx
        .insert(netflixAccounts)
        .values({
          accountName,
          email,
          password,
          maxProfiles,
          renewalDate,
          monthlyCostFcfa,
          notes,
        })
        .returning();

      if (recordExpenseNow && monthlyCostFcfa > 0) {
        await tx.insert(expenses).values({
          category: "netflix_account",
          description: `Achat / Recharge ${accountName} (${email})`,
          amountFcfa: monthlyCostFcfa,
          expenseDate: today,
          notes: `Compte maître Netflix #${acc.id}`,
        });
      }

      await tx.insert(activityLogs).values({
        actionType: "NETFLIX_ACCOUNT_CREATED",
        entityType: "system",
        entityId: acc.id,
        summary: `Compte maître ajouté : ${accountName} (${email})${
          recordExpenseNow && monthlyCostFcfa > 0
            ? ` • -${formatFCFA(monthlyCostFcfa)}`
            : ""
        }`,
      });

      return acc;
    });

    return Response.json({ account: created }, { status: 201 });
  } catch (err) {
    console.error("Netflix account POST error:", err);
    return Response.json(
      { error: "Erreur lors de la création du compte Netflix." },
      { status: 500 }
    );
  }
}
