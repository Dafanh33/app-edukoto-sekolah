import { noStoreJson } from "@/server/security";
import {
  createUser,
  deleteUser,
  listUsers,
  updateUser,
} from "@/server/store";
import type { UserRole } from "@/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  const role = url.searchParams.get("role") as UserRole | null;
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const users = await listUsers(schoolId, role || undefined);
  return noStoreJson({ users });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId || !body.name || !body.identifier || !body.role) {
      return noStoreJson(
        { error: "Data nama, peran, dan NISN/NIP/Username wajib diisi" },
        400
      );
    }
    const user = await createUser({
      schoolId: body.schoolId,
      role: body.role,
      name: body.name,
      identifier: body.identifier,
      password: body.password,
      gender: body.gender,
      className: body.className,
      faceRegistered: body.faceRegistered,
      facePhotoUrl: body.facePhotoUrl,
      facePhotoLeft: body.facePhotoLeft,
      facePhotoRight: body.facePhotoRight,
      faceSignature: body.faceSignature,
      faceDescriptor: body.faceDescriptor,
      faceDescriptors: body.faceDescriptors,
      faceAngles: body.faceAngles,
    });
    return noStoreJson({ user }, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isDuplicate = msg.includes("DUPLICATE_FACE");
    return noStoreJson(
      { error: msg.replace("DUPLICATE_FACE: ", "") },
      isDuplicate ? 409 : 400
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    if (!body.id) {
      return noStoreJson({ error: "id wajib diisi" }, 400);
    }
    const user = await updateUser(body.id, {
      name: body.name,
      identifier: body.identifier,
      gender: body.gender,
      className: body.className,
    });
    if (!user) {
      return noStoreJson({ error: "Pengguna tidak ditemukan" }, 404);
    }
    return noStoreJson({ user });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal memperbarui data pengguna", detail: String(err) },
      400
    );
  }
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return noStoreJson({ error: "id wajib diisi" }, 400);
  }
  const deleted = await deleteUser(id);
  return noStoreJson({ deleted });
}
