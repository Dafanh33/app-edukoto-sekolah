import { submitAssignment } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.assignmentId || !body.studentId || !body.answerText) {
      return Response.json(
        { error: "Jawaban tugas dan identitas siswa wajib diisi" },
        { status: 400 }
      );
    }
    const submission = await submitAssignment({
      assignmentId: body.assignmentId,
      studentId: body.studentId,
      studentName: body.studentName,
      studentClassName: body.studentClassName,
      answerText: body.answerText,
      attachmentUrl: body.attachmentUrl,
      photoUrl: body.photoUrl,
    });
    if (!submission) {
      return Response.json(
        { error: "Tugas tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ submission }, { status: 201 });
  } catch (err) {
    return Response.json(
      { error: "Gagal mengirim tugas", detail: String(err) },
      { status: 400 }
    );
  }
}
