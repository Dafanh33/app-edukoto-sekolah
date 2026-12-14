import { addAssignment } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.courseId || !body.title || !body.dueDate) {
      return Response.json(
        { error: "courseId, judul, dan tenggat waktu wajib diisi" },
        { status: 400 }
      );
    }
    const assignment = await addAssignment({
      courseId: body.courseId,
      title: body.title,
      description: body.description || "",
      dueDate: body.dueDate,
      maxScore: body.maxScore ? Number(body.maxScore) : 100,
    });
    if (!assignment) {
      return Response.json(
        { error: "Kelas tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ assignment }, { status: 201 });
  } catch (err) {
    return Response.json(
      { error: "Gagal membuat tugas baru", detail: String(err) },
      { status: 400 }
    );
  }
}
