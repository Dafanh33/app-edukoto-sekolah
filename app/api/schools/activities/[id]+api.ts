import { deleteSchoolActivity, updateSchoolActivity } from "@/server/store";

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const body = await req.json();
    const activity = await updateSchoolActivity(id, {
      category: body.category,
      title: body.title,
      description: body.description,
      eventDate: body.eventDate,
      location: body.location,
      photoUrl: body.photoUrl,
    });
    if (!activity) {
      return Response.json(
        { error: "Kegiatan sekolah tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ activity });
  } catch (err) {
    return Response.json(
      { error: "Gagal memperbarui kegiatan sekolah", detail: String(err) },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: Request, { id }: Record<string, string>) {
  const deleted = await deleteSchoolActivity(id);
  return Response.json({ deleted });
}
