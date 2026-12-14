import { getSchoolById, listDailyLogs } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  const date = url.searchParams.get("date") || undefined;
  const format = url.searchParams.get("format") || "json";

  if (!schoolId) {
    return Response.json({ error: "schoolId wajib diisi" }, { status: 400 });
  }

  const [school, logs] = await Promise.all([
    getSchoolById(schoolId),
    listDailyLogs(schoolId, date),
  ]);

  if (format === "csv") {
    const header = [
      "Sekolah",
      "Tanggal",
      "Nama Siswa",
      "Kelas",
      "Jam Masuk",
      "Status Masuk",
      "Jam Pulang",
      "Status Pulang",
      "Sikap Harian",
      "Catatan Wali Kelas",
    ].join(",");

    const escapeCsv = (v: string) => `"${String(v).replace(/"/g, '""')}"`;

    const lines = logs.map((l) =>
      [
        escapeCsv(school?.shortName || schoolId),
        escapeCsv(l.date),
        escapeCsv(l.studentName || "-"),
        escapeCsv(l.className || "-"),
        escapeCsv(l.attendance?.checkInTime || "-"),
        escapeCsv(l.attendance?.checkInStatus || "BELUM_ABSEN"),
        escapeCsv(l.attendance?.checkOutTime || "-"),
        escapeCsv(l.attendance?.checkOutStatus || "BELUM_PULANG"),
        escapeCsv(l.attitude),
        escapeCsv(l.teacherNote),
      ].join(",")
    );

    const csvContent = [header, ...lines].join("\n");
    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rekap-edukoto-${school?.code || "sekolah"}.csv"`,
      },
    });
  }

  return Response.json({
    school,
    date: logs[0]?.date,
    totalStudents: logs.length,
    logs,
  });
}
