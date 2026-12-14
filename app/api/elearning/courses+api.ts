import { noStoreJson } from "@/server/security";
import { createCourse, listCourses } from "@/server/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const schoolId = url.searchParams.get("schoolId");
  if (!schoolId) {
    return noStoreJson({ error: "schoolId wajib diisi" }, 400);
  }
  const courses = await listCourses(schoolId);
  return noStoreJson({ courses });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.schoolId || !body.teacherId || !body.title || !body.subject) {
      return noStoreJson(
        { error: "Data kelas dan mata pelajaran belum lengkap" },
        400
      );
    }
    const course = await createCourse({
      schoolId: body.schoolId,
      teacherId: body.teacherId,
      teacherName: body.teacherName,
      title: body.title,
      subject: body.subject,
      className: body.className || "Umum",
      description: body.description || "",
    });
    return noStoreJson({ course }, 201);
  } catch (err) {
    return noStoreJson(
      { error: "Gagal membuat kelas baru", detail: String(err) },
      400
    );
  }
}
