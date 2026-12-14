import { getSessionFromRequest, noStoreJson } from "@/server/security";
import { reviewStudentRegRequest } from "@/server/store";

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);

    if (
      session &&
      session.role !== "SUPER_ADMIN" &&
      session.role !== "ADMIN"
    ) {
      return noStoreJson(
        {
          error:
            "Hanya Admin Sekolah atau Super Admin yang dapat menyetujui pendaftaran akun siswa.",
        },
        403
      );
    }

    const decision = body.decision === "APPROVED" ? "APPROVED" : "REJECTED";
    const reviewerName =
      session?.name || body.reviewerName || "Admin EduKoto IV Koto";

    const updated = await reviewStudentRegRequest(id, decision, reviewerName);
    if (!updated) {
      return noStoreJson(
        { error: "Pengajuan pendaftaran siswa tidak ditemukan." },
        404
      );
    }
    return noStoreJson({ request: updated });
  } catch (err) {
    return noStoreJson(
      {
        error: "Gagal memproses persetujuan akun siswa.",
        detail: String(err),
      },
      400
    );
  }
}
