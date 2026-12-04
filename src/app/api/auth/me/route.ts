import { ensureDatabaseReady } from "@/db/seed";
import {
  isAccessPasswordEnabled,
  isAuthorizedRequest,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseReady();
    const lockEnabled = isAccessPasswordEnabled();
    const authenticated = await isAuthorizedRequest();

    return Response.json({
      lockEnabled,
      authenticated,
    });
  } catch (err) {
    console.error("Auth me error:", err);
    return Response.json(
      { lockEnabled: false, authenticated: false },
      { status: 500 }
    );
  }
}
