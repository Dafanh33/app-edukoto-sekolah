import { getSessionFromRequest, noStoreJson } from "@/server/security";
import { createResetRequest, listResetRequests } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolIdParam = url.searchParams.get("schoolId") || undefined;
  const session = getSessionFromRequest(req);

  const scopedSchoolId =
    session?.role === "SUPER_ADMIN"
      ? undefined
      : session?.role === "ADMIN"
      ? session.schoolId
      : schoolIdParam;

  const requests = await listResetRequests(scopedSchoolId);
  return noStoreJson({ requests });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId || !body.currentIdentifier || !body.fullName) {
      return noStoreJson(
        {
          error:
            "Sekolah, Username/NISN saat ini, dan Nama Lengkap wajib diisi.",
        },
        400
      );
    }
    if (!body.requestedUsername && !body.requestedPassword) {
      return noStoreJson(
        {
          error:
            "Isi minimal Username Baru atau Kata Sandi Baru yang diinginkan.",
        },
        400
      );
    }
    const request = await createResetRequest({
      schoolId: body.schoolId,
      currentIdentifier: body.currentIdentifier,
      fullName: body.fullName,
      requestedUsername: body.requestedUsername,
      requestedPassword: body.requestedPassword,
      reason: body.reason,
    });
    return noStoreJson({ request }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal mengirim pengajuan reset akun", detail: String(err) },
      400
    );
  }
}
