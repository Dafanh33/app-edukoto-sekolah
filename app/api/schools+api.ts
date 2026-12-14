import {
  getSessionFromRequest,
  noStoreJson,
  verifyPassword,
} from "@/server/security";
import { createSchool, listSchools } from "@/server/store";

export async function GET() {
  const schools = await listSchools();
  return noStoreJson({ schools });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);

    // Allow either authenticated SUPER_ADMIN session OR explicit Super Admin credentials from Login Screen CRUD
    const isAuthorizedSession = session?.role === "SUPER_ADMIN";
    const isAuthorizedInline =
      String(body.superAdminUser || "").trim().toLowerCase() === "ivkoto" &&
      verifyPassword(String(body.superAdminPass || ""), "dnhkknugm2027*");

    if (!isAuthorizedSession && !isAuthorizedInline) {
      return noStoreJson(
        {
          error:
            "Hanya Super Admin (ivkoto) yang berwenang menambah sekolah baru.",
        },
        403
      );
    }

    if (!body.name || !body.nagari || !body.level) {
      return noStoreJson(
        { error: "Nama sekolah, jenjang, dan nama nagari wajib diisi." },
        400
      );
    }

    const result = await createSchool({
      name: body.name,
      shortName: body.shortName,
      level: body.level,
      nagari: body.nagari,
      address: body.address,
      motto: body.motto,
      profileSummary: body.profileSummary,
      cutoffTime: body.cutoffTime,
      dismissalTime: body.dismissalTime,
      adminUsername: body.adminUsername,
    });

    return noStoreJson(result, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal menambahkan sekolah baru", detail: String(err) },
      400
    );
  }
}
