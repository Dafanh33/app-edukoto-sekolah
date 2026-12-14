import { noStoreJson } from "@/server/security";
import { listAttendance } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  const date = url.searchParams.get("date") || undefined;
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const attendances = await listAttendance(schoolId, date);
  return noStoreJson({ attendances });
}
