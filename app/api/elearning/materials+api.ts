import { addMaterial } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.courseId || !body.title || !body.content) {
      return Response.json(
        { error: "courseId, judul, dan isi materi wajib diisi" },
        { status: 400 }
      );
    }
    const material = await addMaterial({
      courseId: body.courseId,
      title: body.title,
      content: body.content,
      videoUrl: body.videoUrl,
      docUrl: body.docUrl,
    });
    if (!material) {
      return Response.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ material }, { status: 201 });
  } catch (err) {
    return Response.json(
      { error: "Gagal menambah materi", detail: String(err) },
      { status: 400 }
    );
  }
}
