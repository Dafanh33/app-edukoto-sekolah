import { noStoreJson } from "@/server/security";
import { scanAttendance } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId || !body.mode) {
      return noStoreJson({ error: "schoolId dan mode wajib diisi" }, 400);
    }
    const result = await scanAttendance({
      schoolId: body.schoolId,
      studentId: body.studentId,
      detectedFaceOwnerId: body.detectedFaceOwnerId,
      probeDescriptor: body.probeDescriptor,
      mode: body.mode,
      gateLabel: body.gateLabel,
      timeOverride: body.timeOverride,
      statusOverride: body.statusOverride,
      confidence: body.confidence,
      isManual: Boolean(body.isManual),
    });
    return noStoreJson({
      ...result,
      attendance: result.attendance,
    });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal memproses absensi wajah", detail: String(err) },
      400
    );
  }
}
