import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";
import { getFullBusinessSnapshot } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const { errorResponse } = await requireApiAuth();
    if (errorResponse) return errorResponse;

    const snapshot = await getFullBusinessSnapshot();
    return Response.json(snapshot);
  } catch (err) {
    console.error("Dashboard GET error:", err);
    return Response.json(
      { error: "Impossible de charger le tableau de bord." },
      { status: 500 }
    );
  }
}
