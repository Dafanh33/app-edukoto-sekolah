import {
  canManageSchool,
  getSessionFromRequest,
  noStoreJson,
  verifyPassword,
} from "@/server/security";
import { deleteSchool, getSchoolById, updateSchool } from "@/server/store";

export async function GET(_req: Request, { id }: Record<string, string>) {
  const school = await getSchoolById(id);
  if (!school) {
    return noStoreJson({ error: "Sekolah tidak ditemukan" }, 404);
  }
  return noStoreJson({ school });
}

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    const isAuthorizedInline =
      String(body.superAdminUser || "").trim().toLowerCase() === "ivkoto" &&
      verifyPassword(String(body.superAdminPass || ""), "dnhkknugm2027*");

    if (session && !canManageSchool(session, id) && !isAuthorizedInline) {
      return noStoreJson(
        { error: "Anda tidak memiliki izin mengubah profil sekolah ini." },
        403
      );
    }

    const updated = await updateSchool(id, {
      name: body.name,
      shortName: body.shortName,
      level: body.level,
      nagari: body.nagari,
      address: body.address,
      motto: body.motto,
      profileSummary: body.profileSummary,
      locationCoords: body.locationCoords,
      logoUrl: body.logoUrl,
      loginBgUrl: body.loginBgUrl,
      loginBgType: body.loginBgType,
      dashboardBgUrl: body.dashboardBgUrl,
      dashboardBgType: body.dashboardBgType,
      accentColor: body.accentColor,
      cutoffTime: body.cutoffTime,
      dismissalTime: body.dismissalTime,
    });
    if (!updated) {
      return noStoreJson({ error: "Sekolah tidak ditemukan" }, 404);
    }
    return noStoreJson({ school: updated });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal memperbarui identitas sekolah", detail: String(err) },
      400
    );
  }
}

export async function DELETE(req: Request, { id }: Record<string, string>) {
  try {
    const session = getSessionFromRequest(req);
    const url = new URL(req.url);
    const inlineUser = url.searchParams.get("superAdminUser") || "";
    const inlinePass = url.searchParams.get("superAdminPass") || "";
    const isAuthorizedInline =
      inlineUser.trim().toLowerCase() === "ivkoto" &&
      verifyPassword(inlinePass, "dnhkknugm2027*");

    if (session?.role !== "SUPER_ADMIN" && !isAuthorizedInline) {
      return noStoreJson(
        { error: "Hanya Super Admin (ivkoto) yang dapat menghapus sekolah." },
        403
      );
    }

    const deleted = await deleteSchool(id);
    if (!deleted) {
      return noStoreJson(
        { error: "Sekolah tidak dapat dihapus atau tidak ditemukan." },
        400
      );
    }
    return noStoreJson({ deleted: true });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal menghapus sekolah", detail: String(err) },
      400
    );
  }
}
