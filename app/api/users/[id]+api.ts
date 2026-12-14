import { getSessionFromRequest, noStoreJson } from "@/server/security";
import { deleteUser, updateUser } from "@/server/store";

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const session = getSessionFromRequest(req);
    if (session?.role === "STUDENT" && session.userId !== id) {
      return noStoreJson(
        { error: "Siswa tidak diizinkan mengubah data siswa lain." },
        403
      );
    }

    const body = await req.json();
    const user = await updateUser(id, {
      name: body.name,
      identifier: body.identifier,
      gender: body.gender,
      className: body.className,
    });
    if (!user) {
      return noStoreJson({ error: "Pengguna tidak ditemukan." }, 404);
    }
    return noStoreJson({ user });
  } catch (err) {
    return noStoreJson(
      { error: "Gagal memperbarui data pengguna.", detail: String(err) },
      400
    );
  }
}

export async function DELETE(req: Request, { id }: Record<string, string>) {
  const session = getSessionFromRequest(req);
  if (session?.role === "STUDENT") {
    return noStoreJson({ error: "Akses ditolak untuk akun siswa." }, 403);
  }
  const deleted = await deleteUser(id);
  return noStoreJson({ deleted });
}
