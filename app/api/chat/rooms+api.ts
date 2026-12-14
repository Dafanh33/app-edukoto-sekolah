import { noStoreJson } from "@/server/security";
import { createOrOpenChatRoom, listChatRooms } from "@/server/store";
import type { ChatRoomType, UserRole } from "@/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  const userId = url.searchParams.get("userId");
  const role = (url.searchParams.get("role") || "STUDENT") as UserRole;
  const className = url.searchParams.get("className");

  if (!schoolId || !userId) {
    return noStoreJson({ error: "schoolId dan userId wajib diisi" }, 400);
  }

  const rooms = await listChatRooms({
    schoolId,
    userId,
    role,
    className,
  });
  return noStoreJson({ rooms });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.type) {
      return noStoreJson({ error: "Tipe ruang chat wajib diisi" }, 400);
    }
    const room = await createOrOpenChatRoom({
      schoolId: body.schoolId ?? null,
      type: body.type as ChatRoomType,
      name: body.name,
      description: body.description,
      className: body.className,
      createdById: body.createdById,
      dmParticipantA: body.dmParticipantA,
      dmParticipantB: body.dmParticipantB,
    });
    return noStoreJson({ room }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal membuat atau membuka ruang percakapan", detail: String(err) },
      400
    );
  }
}
