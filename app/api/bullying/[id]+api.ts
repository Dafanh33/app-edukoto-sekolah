import { updateBullyingReport } from "@/server/store";

export async function PATCH(
  req: Request,
  { id }: Record<string, string>
) {
  try {
    const body = await req.json();
    const report = await updateBullyingReport(id, {
      status: body.status,
      bkNotes: body.bkNotes,
      publicReply: body.publicReply,
    });
    if (!report) {
      return Response.json(
        { error: "Laporan tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ report });
  } catch (err) {
    return Response.json(
      { error: "Gagal memperbarui tindak lanjut BK", detail: String(err) },
      { status: 400 }
    );
  }
}
