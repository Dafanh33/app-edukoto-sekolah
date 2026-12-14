import { noStoreJson } from "@/server/security";
import { deleteMeetingRoom, updateMeetingRoomAction } from "@/server/store";

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const body = await req.json();
    if (!body.action || !body.userId || !body.userName) {
      return noStoreJson(
        { error: "action, userId, dan userName wajib diisi." },
        400
      );
    }
    const meeting = await updateMeetingRoomAction(id, {
      action: body.action,
      userId: body.userId,
      userName: body.userName,
      userRole: body.userRole,
      isMuted: body.isMuted,
      isCameraOff: body.isCameraOff,
      isHandRaised: body.isHandRaised,
      isScreenSharing: body.isScreenSharing,
    });
    if (!meeting) {
      return noStoreJson({ error: "Ruang rapat tidak ditemukan." }, 404);
    }
    return noStoreJson({ meeting });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal memperbarui sesi rapat.", detail: String(err) },
      400
    );
  }
}

export async function DELETE(_req: Request, { id }: Record<string, string>) {
  const deleted = await deleteMeetingRoom(id);
  return noStoreJson({ deleted });
}
