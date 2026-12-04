import { NextRequest } from "next/server";
import { db, appSettings, activityLogs } from "@/db";
import { eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [settings] = await db.select().from(appSettings).limit(1);
  return Response.json({ settings });
}

export async function PATCH(req: NextRequest) {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const [existing] = await db.select().from(appSettings).limit(1);
    if (!existing) {
      return Response.json(
        { error: "Paramètres introuvables." },
        { status: 404 }
      );
    }

    const [updated] = await db
      .update(appSettings)
      .set({
        ...(body.businessName !== undefined
          ? { businessName: String(body.businessName).trim() }
          : {}),
        ...(body.ownerName !== undefined
          ? { ownerName: String(body.ownerName).trim() }
          : {}),
        ...(body.price1Month !== undefined
          ? { price1Month: Math.max(0, Math.round(Number(body.price1Month))) }
          : {}),
        ...(body.price2Months !== undefined
          ? { price2Months: Math.max(0, Math.round(Number(body.price2Months))) }
          : {}),
        ...(body.price3Months !== undefined
          ? { price3Months: Math.max(0, Math.round(Number(body.price3Months))) }
          : {}),
        ...(body.price4Months !== undefined
          ? { price4Months: Math.max(0, Math.round(Number(body.price4Months))) }
          : {}),
        ...(body.price5Months !== undefined
          ? { price5Months: Math.max(0, Math.round(Number(body.price5Months))) }
          : {}),
        ...(body.price6Months !== undefined
          ? { price6Months: Math.max(0, Math.round(Number(body.price6Months))) }
          : {}),
        ...(body.price12Months !== undefined
          ? {
              price12Months: Math.max(
                0,
                Math.round(Number(body.price12Months))
              ),
            }
          : {}),
        ...(body.whatsappTemplateExpiring !== undefined
          ? {
              whatsappTemplateExpiring: String(
                body.whatsappTemplateExpiring
              ),
            }
          : {}),
        ...(body.whatsappTemplateExpired !== undefined
          ? {
              whatsappTemplateExpired: String(body.whatsappTemplateExpired),
            }
          : {}),
        ...(body.whatsappTemplateUnpaid !== undefined
          ? { whatsappTemplateUnpaid: String(body.whatsappTemplateUnpaid) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(appSettings.id, existing.id))
      .returning();

    await db.insert(activityLogs).values({
      actionType: "SETTINGS_UPDATED",
      entityType: "system",
      summary: "Paramètres & tarifs FCFA mis à jour",
    });

    return Response.json({ settings: updated });
  } catch (err) {
    console.error("Settings PATCH error:", err);
    return Response.json(
      { error: "Erreur lors de la mise à jour des paramètres." },
      { status: 500 }
    );
  }
}
