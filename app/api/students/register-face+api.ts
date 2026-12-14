import { isLocalDeviceUri, noStoreJson } from "@/server/security";
import { registerStudentFace } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.studentId) {
      return noStoreJson({ error: "studentId wajib diisi" }, 400);
    }

    const frontRaw = body.photoFrontUrl || body.photoUrl;
    if (
      isLocalDeviceUri(frontRaw) ||
      isLocalDeviceUri(body.photoLeftUrl) ||
      isLocalDeviceUri(body.photoRightUrl)
    ) {
      return noStoreJson(
        {
          error:
            "Foto wajah harus berupa Data URI Base64 terkompresi (bukan path file:// lokal perangkat) agar tersinkron lintas perangkat.",
        },
        400
      );
    }

    const user = await registerStudentFace({
      studentId: body.studentId,
      photoFrontUrl: frontRaw,
      photoLeftUrl: body.photoLeftUrl,
      photoRightUrl: body.photoRightUrl,
      faceSignature: body.faceSignature,
      faceDescriptor: body.faceDescriptor,
      faceDescriptors: body.faceDescriptors,
      anglesCompleted: body.anglesCompleted ?? 3,
    });
    if (!user) {
      return noStoreJson({ error: "Siswa tidak ditemukan" }, 404);
    }
    return noStoreJson({ user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isDuplicate = msg.includes("DUPLICATE_FACE");
    return noStoreJson(
      { error: msg.replace("DUPLICATE_FACE: ", "") },
      isDuplicate ? 409 : 400
    );
  }
}
