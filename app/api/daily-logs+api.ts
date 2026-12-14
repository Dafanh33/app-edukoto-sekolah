import { noStoreJson } from "@/server/security";
import { listDailyLogs, upsertDailyLog } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  const date = url.searchParams.get("date") || undefined;
  const studentId = url.searchParams.get("studentId") || undefined;
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const logs = await listDailyLogs(schoolId, date, studentId);
  return noStoreJson({ logs });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId || !body.studentId || !body.teacherNote) {
      return noStoreJson(
        { error: "schoolId, studentId, dan catatan guru wajib diisi" },
        400
      );
    }
    const log = await upsertDailyLog({
      schoolId: body.schoolId,
      studentId: body.studentId,
      date: body.date,
      attitude: body.attitude || "BAIK",
      teacherNote: body.teacherNote,
      authorName: body.authorName || "Wali Kelas",
    });
    if (!log) {
      return noStoreJson({ error: "Siswa tidak ditemukan" }, 404);
    }
    return noStoreJson({ log });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal menyimpan jurnal harian", detail: String(err) },
      400
    );
  }
}
