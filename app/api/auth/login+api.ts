import {
  checkLoginRateLimit,
  clearLoginAttempts,
  recordFailedLogin,
} from "@/server/security";
import { loginUser } from "@/server/store";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId) {
      return Response.json(
        { error: "Pilih sekolah terlebih dahulu" },
        { status: 400 }
      );
    }

    const rateKey = (
      body.identifier ||
      req.headers.get("x-forwarded-for") ||
      "anonymous"
    )
      .toString()
      .toLowerCase();

    if (!body.demoRole) {
      const limit = checkLoginRateLimit(rateKey);
      if (!limit.allowed) {
        return Response.json(
          {
            error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
          },
          { status: 429 }
        );
      }
    }

    const result = await loginUser({
      schoolId: body.schoolId,
      identifier: body.identifier,
      password: body.password,
      demoRole: body.demoRole,
    });

    if (!result) {
      if (!body.demoRole) recordFailedLogin(rateKey);
      return Response.json(
        { error: "Username / NISN / Password tidak cocok." },
        { status: 401 }
      );
    }

    clearLoginAttempts(rateKey);
    return Response.json(result);
  } catch (err) {
    return Response.json(
      { error: "Permintaan login tidak valid", detail: String(err) },
      { status: 400 }
    );
  }
}
