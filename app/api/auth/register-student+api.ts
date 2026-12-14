import { getSessionFromRequest, noStoreJson } from "@/server/security";
import {
  createStudentRegRequest,
  listStudentRegRequests,
} from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolIdParam = url.searchParams.get("schoolId") || undefined;
  const session = getSessionFromRequest(req);

  // SUPER_ADMIN sees ALL pending/reviewed student registration requests across all schools.
  // School ADMIN sees requests matching their canonical schoolId (or code/admin slug).
  let scopedSchoolId: string | undefined;
  if (session?.role === "SUPER_ADMIN") {
    scopedSchoolId = undefined;
  } else if (session?.role === "ADMIN") {
    scopedSchoolId = session.schoolId || schoolIdParam;
  } else {
    scopedSchoolId = schoolIdParam;
  }

  const requests = await listStudentRegRequests(scopedSchoolId);
  return noStoreJson({ requests });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (
      !body.schoolId ||
      !body.fullName ||
      !body.nisn ||
      !body.className ||
      !body.password
    ) {
      return noStoreJson(
        {
          error:
            "Sekolah, Nama Lengkap, NISN, Kelas, dan Password wajib diisi.",
        },
        400
      );
    }
    const request = await createStudentRegRequest({
      schoolId: String(body.schoolId),
      fullName: String(body.fullName),
      nisn: String(body.nisn),
      className: String(body.className),
      gender: body.gender === "PEREMPUAN" ? "PEREMPUAN" : "LAKI_LAKI",
      password: String(body.password),
    });
    return noStoreJson({ request }, 201);
  } catch (err) {
    return noStoreJson(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengirim pendaftaran akun siswa.",
      },
      400
    );
  }
}
