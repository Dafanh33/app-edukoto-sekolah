import { noStoreJson } from "@/server/security";
import { createBullyingReport, listBullyingReports } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const reports = await listBullyingReports(schoolId);
  return noStoreJson({ reports });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (
      !body.schoolId ||
      !body.category ||
      !body.location ||
      !body.urgency ||
      !body.chronology
    ) {
      return noStoreJson(
        { error: "Lengkapi kategori, lokasi, urgensi, dan kronologi kejadian" },
        400
      );
    }
    const report = await createBullyingReport({
      schoolId: body.schoolId,
      reporterId: body.reporterId,
      reporterName: body.reporterName,
      isAnonymous: body.isAnonymous !== false,
      category: body.category,
      location: body.location,
      urgency: body.urgency,
      chronology: body.chronology,
      evidenceUrl: body.evidenceUrl,
    });
    return noStoreJson({ report }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal mengirim laporan rahasia", detail: String(err) },
      400
    );
  }
}
