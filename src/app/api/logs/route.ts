import { NextRequest } from "next/server";
import { db, activityLogs } from "@/db";
import { desc, eq } from "drizzle-orm";
import { ensureDatabaseReady } from "@/db/seed";
import { requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureDatabaseReady();
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const entityType = req.nextUrl.searchParams.get("entityType");
  const limit = Math.min(
    250,
    Math.max(10, Number(req.nextUrl.searchParams.get("limit") ?? 100))
  );

  const logs =
    entityType && entityType !== "all"
      ? await db
          .select()
          .from(activityLogs)
          .where(eq(activityLogs.entityType, entityType))
          .orderBy(desc(activityLogs.createdAt))
          .limit(limit)
      : await db
          .select()
          .from(activityLogs)
          .orderBy(desc(activityLogs.createdAt))
          .limit(limit);

  return Response.json({
    logs: logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}
