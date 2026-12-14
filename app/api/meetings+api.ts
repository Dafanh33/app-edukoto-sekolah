import { noStoreJson } from "@/server/security";
import { createMeetingRoom, listMeetingRooms } from "@/server/store";
import type { MeetingStatus, MeetingTarget, UserRole } from "@/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  const code = url.searchParams.get("code") || undefined;
  if (!schoolId && !code) {
    return noStoreJson({ error: "schoolId atau code wajib diisi" }, 400);
  }
  const meetings = await listMeetingRooms(schoolId || "", code);
  return noStoreJson({ meetings });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId || !body.title || !body.hostId || !body.hostName) {
      return noStoreJson(
        { error: "Judul rapat, sekolah, dan host wajib diisi." },
        400
      );
    }
    const meeting = await createMeetingRoom({
      schoolId: body.schoolId,
      title: body.title,
      description: body.description,
      targetAudience: (body.targetAudience || "SELURUH_SEKOLAH") as MeetingTarget,
      targetClass: body.targetClass,
      hostId: body.hostId,
      hostName: body.hostName,
      hostRole: (body.hostRole || "TEACHER") as UserRole,
      status: (body.status || "LIVE") as MeetingStatus,
      scheduledAt: body.scheduledAt,
    });
    return noStoreJson({ meeting }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal membuat ruang EduMeet", detail: String(err) },
      400
    );
  }
}
