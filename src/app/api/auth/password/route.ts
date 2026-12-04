export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { db, users, activityLogs } from "@/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, requireApiAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse || !user) return errorResponse!;

  try {
    const body = await req.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const displayName = body.displayName ? String(body.displayName).trim() : undefined;

    if (newPassword && newPassword.length < 6) {
      return Response.json(
        { error: "Le nouveau mot de passe doit contenir au moins 6 caractères." },
        { status: 400 }
      );
    }

    const [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (!dbUser) {
      return Response.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    if (newPassword) {
      if (!verifyPassword(currentPassword, dbUser.passwordHash)) {
        return Response.json(
          { error: "Le mot de passe actuel est incorrect." },
          { status: 400 }
        );
      }
    }

    await db
      .update(users)
      .set({
        ...(newPassword ? { passwordHash: hashPassword(newPassword), isDefaultPassword: false } : {}),
        ...(displayName ? { displayName } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await db.insert(activityLogs).values({
      actionType: "PASSWORD_CHANGED",
      entityType: "auth",
      entityId: user.id,
      summary: newPassword
        ? "Mot de passe administrateur mis à jour"
        : "Profil administrateur mis à jour",
    });

    return Response.json({ ok: true });
  } catch (err) {
    console.error("Password update error:", err);
    return Response.json(
      { error: "Erreur lors de la mise à jour de sécurité." },
      { status: 500 }
    );
  }
}
