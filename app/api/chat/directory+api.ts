import { noStoreJson } from "@/server/security";
import { listChatDirectory } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const users = await listChatDirectory(schoolId);
  return noStoreJson({ users });
}
