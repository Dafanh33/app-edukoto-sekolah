import { isLocalDeviceUri, noStoreJson } from "@/server/security";
import { listChatMessages, sendChatMessage } from "@/server/store";
import type { UserRole } from "@/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const roomId = url.searchParams.get("roomId");
  const viewerId = url.searchParams.get("viewerId") || undefined;

  if (!roomId) {
    return noStoreJson({ error: "roomId wajib diisi" }, 400);
  }
  const messages = await listChatMessages(roomId, viewerId);
  return noStoreJson({ messages });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (
      !body.roomId ||
      !body.senderId ||
      !body.senderName ||
      (!body.content && !body.attachmentUrl)
    ) {
      return noStoreJson(
        { error: "roomId, pengirim, dan isi pesan wajib diisi" },
        400
      );
    }

    if (body.attachmentUrl && isLocalDeviceUri(body.attachmentUrl)) {
      return noStoreJson(
        {
          error:
            "Lampiran gambar harus berformat Data URI Base64 / HTTPS agar terlihat di perangkat lain.",
        },
        400
      );
    }

    const message = await sendChatMessage({
      roomId: body.roomId,
      schoolId: body.schoolId ?? null,
      senderId: body.senderId,
      senderName: body.senderName,
      senderRole: (body.senderRole || "STUDENT") as UserRole,
      content: body.content || (body.attachmentName ? `[Lampiran: ${body.attachmentName}]` : "[Lampiran Foto]"),
      attachmentUrl: body.attachmentUrl,
      attachmentName: body.attachmentName,
      replyToId: body.replyToId,
      replyToSender: body.replyToSender,
      replyToPreview: body.replyToPreview,
    });
    return noStoreJson({ message }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal mengirim pesan", detail: String(err) },
      400
    );
  }
}
