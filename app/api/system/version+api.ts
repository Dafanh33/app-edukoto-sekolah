import { getSessionFromRequest, noStoreJson } from "@/server/security";
import {
  getLatestSystemRelease,
  publishSystemRelease,
} from "@/server/store";

export async function GET() {
  const release = await getLatestSystemRelease();
  return noStoreJson({ release });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const session = getSessionFromRequest(req);
    if (session && session.role !== "SUPER_ADMIN") {
      return noStoreJson(
        {
          error:
            "Hanya Super Admin (ivkoto) yang dapat merilis pembaruan sistem OTA.",
        },
        403
      );
    }
    if (!body.version || !body.releaseNotes) {
      return noStoreJson(
        { error: "Nomor versi dan catatan pembaruan wajib diisi." },
        400
      );
    }
    const release = await publishSystemRelease({
      version: body.version,
      releaseNotes: body.releaseNotes,
      forceUpdate: Boolean(body.forceUpdate),
      publishedBy: session?.name || "Dafa Novran Hasjrullah",
    });
    return noStoreJson({ release }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal merilis pembaruan sistem", detail: String(err) },
      400
    );
  }
}
