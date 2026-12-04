export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { ensureDatabaseReady } from "@/db/seed";
import {
  isAccessPasswordEnabled,
  verifyAccessPassword,
  setSessionCookie,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();

    if (!isAccessPasswordEnabled()) {
      const token = await setSessionCookie();
      return Response.json({ ok: true, token });
    }

    const body = await req.json().catch(() => ({}));
    const password = String(body.password ?? "");

    if (!password.trim() || !verifyAccessPassword(password)) {
      return Response.json(
        { error: "Code d'accès incorrect." },
        { status: 401 }
      );
    }

    const token = await setSessionCookie();
    return Response.json({ ok: true, token });
  } catch (err) {
    console.error("Access unlock error:", err);
    return Response.json(
      { error: "Erreur lors de la vérification." },
      { status: 500 }
    );
  }
}
