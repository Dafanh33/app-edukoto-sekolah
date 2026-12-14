import { getSessionFromRequest } from "@/server/security";
import { reviewResetRequest } from "@/server/store";

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);

    if (
      session &&
      session.role !== "SUPER_ADMIN" &&
      session.role !== "ADMIN"
    ) {
      return Response.json(
        { error: "Hanya Super Admin atau Admin Sekolah yang dapat menyetujui reset akun." },
        { status: 403 }
      );
    }

    const decision = body.decision === "APPROVED" ? "APPROVED" : "REJECTED";
    const reviewerName =
      session?.name || body.reviewerName || "Admin EduKoto IV Koto";

    const updated = await reviewResetRequest(id, decision, reviewerName);
    if (!updated) {
      return Response.json(
        { error: "Pengajuan reset tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ request: updated });
  } catch (err) {
    return Response.json(
      { error: "Gagal memproses persetujuan reset akun", detail: String(err) },
      { status: 400 }
    );
  }
}
