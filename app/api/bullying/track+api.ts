import { trackBullyingReport } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (!code) {
    return Response.json(
      { error: "Masukkan kode pelacakan rahasia (contoh: SAFE-IVK-2027)" },
      { status: 400 }
    );
  }
  const result = await trackBullyingReport(code);
  if (!result) {
    return Response.json(
      { error: "Kode pelacakan tidak ditemukan" },
      { status: 404 }
    );
  }
  return Response.json({ report: result });
}
