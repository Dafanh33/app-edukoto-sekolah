import {
  deleteAttendanceRecord,
  updateAttendanceRecord,
} from "@/server/store";

export async function PATCH(req: Request, { id }: Record<string, string>) {
  try {
    const body = await req.json();
    const attendance = await updateAttendanceRecord(id, {
      checkInTime: body.checkInTime,
      checkInStatus: body.checkInStatus,
      checkOutTime: body.checkOutTime,
      checkOutStatus: body.checkOutStatus,
      gateLabel: body.gateLabel,
    });
    if (!attendance) {
      return Response.json(
        { error: "Data absensi tidak ditemukan" },
        { status: 404 }
      );
    }
    return Response.json({ attendance });
  } catch (err) {
    return Response.json(
      { error: "Gagal mengubah data absensi", detail: String(err) },
      { status: 400 }
    );
  }
}

export async function DELETE(_req: Request, { id }: Record<string, string>) {
  const deleted = await deleteAttendanceRecord(id);
  return Response.json({ deleted });
}
