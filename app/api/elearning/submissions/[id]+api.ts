import { gradeSubmission } from "@/server/store";

export async function PATCH(
  req: Request,
  { id }: Record<string, string>
) {
  try {
    const body = await req.json();
    if (body.score === undefined || body.score === null) {
      return Response.json({ error: "Nilai wajib diisi" }, { status: 400 });
    }
    const submission = await gradeSubmission(
      id,
      Number(body.score),
      body.feedback || ""
    );
    if (!submission) {
      return Response.json(
        { error: "Pengumpulan tugas tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ submission });
  } catch (err) {
    return Response.json(
      { error: "Gagal menyimpan penilaian", detail: String(err) },
      { status: 400 }
    );
  }
}
