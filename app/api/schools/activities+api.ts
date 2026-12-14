import {
  canManageSchool,
  getSessionFromRequest,
  noStoreJson,
} from "@/server/security";
import { createSchoolActivity, listSchoolActivities } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const activities = await listSchoolActivities(schoolId);
  return noStoreJson({ activities });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    if (session && !canManageSchool(session, body.schoolId)) {
      return noStoreJson(
        {
          error:
            "Hanya Admin Sekolah atau Super Admin yang dapat menambah kegiatan.",
        },
        403
      );
    }
    if (!body.schoolId || !body.category || !body.title || !body.description) {
      return noStoreJson(
        { error: "Kategori, judul, dan deskripsi kegiatan wajib diisi." },
        400
      );
    }
    const activity = await createSchoolActivity({
      schoolId: body.schoolId,
      category: body.category,
      title: body.title,
      description: body.description,
      eventDate: body.eventDate,
      location: body.location,
      photoUrl: body.photoUrl,
    });
    return noStoreJson({ activity }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal menambah kegiatan sekolah", detail: String(err) },
      400
    );
  }
}
