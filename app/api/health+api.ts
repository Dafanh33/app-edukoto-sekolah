import { hasDatabaseUrl } from "@/server/prisma";

export async function GET() {
  return Response.json({
    ok: true,
    service: "EduKoto IV Koto Centralized API",
    databaseConfigured: hasDatabaseUrl(),
    timestamp: new Date().toISOString(),
  });
}
