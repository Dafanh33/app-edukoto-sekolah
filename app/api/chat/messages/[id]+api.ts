import { noStoreJson } from "@/server/security";
import { deleteChatMessage, togglePinChatMessage } from "@/server/store";

export async function PATCH(_req: Request, { id }: Record<string, string>) {
  try {
    const message = await togglePinChatMessage(id);
    if (!message) {
      return noStoreJson({ error: "Pesan tidak ditemukan" }, 404);
    }
    return noStoreJson({ message });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal menyematkan pesan", detail: String(err) },
      400
    );
  }
}

export async function DELETE(_req: Request, { id }: Record<string, string>) {
  const deleted = await deleteChatMessage(id);
  return noStoreJson({ deleted });
}
