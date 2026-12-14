import type {
  ActivityCategory,
  AttitudeLevel,
  BullyingCategory,
  CheckInStatus,
  CheckOutStatus,
  Gender,
  ReportStatus,
  ResetRequestStatus,
  UrgencyLevel,
  UserRole,
} from "@/types";

export const COLORS = {
  emerald: "#065F46",
  emeraldDark: "#064E3B",
  emeraldLight: "#ECFDF5",
  gold: "#D97706",
  goldLight: "#FEF3C7",
  marawa: "#7F1D1D",
  danger: "#DC2626",
  dangerLight: "#FEE2E2",
  paper: "#F8FAFC",
  white: "#FFFFFF",
  slate900: "#0F172A",
  slate700: "#334155",
  slate500: "#64748B",
  slate200: "#E2E8F0",
};

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  SUPER_ADMIN: {
    label: "Super Admin (KKN / Wali Nagari / Camat)",
    shortLabel: "Super Admin",
    description: "Akses penuh lintas-sekolah, CRUD sekolah, approval reset & OTA",
    badgeBg: "#FEF3C7",
    badgeText: "#92400E",
  },
  ADMIN: {
    label: "Admin Sekolah (Kepsek / TU / Guru)",
    shortLabel: "Admin Sekolah",
    description: "Kelola tampilan, logo, profil kegiatan, siswa, & persetujuan reset",
    badgeBg: "#ECFDF5",
    badgeText: "#065F46",
  },
  KIOSK: {
    label: "Mode Kios Kamera Gerbang/Kelas",
    shortLabel: "Kios Gerbang",
    description: "Pemindai wajah AI 3-sudut otomatis di gerbang pagi & kelas pulang",
    badgeBg: "#FEF3C7",
    badgeText: "#B45309",
  },
  TEACHER: {
    label: "Guru Mapel / Wali Kelas",
    shortLabel: "Guru",
    description: "Kelola materi E-Learning, nilai tugas, & jurnal harian",
    badgeBg: "#EFF6FF",
    badgeText: "#1D4ED8",
  },
  COUNSELOR: {
    label: "Guru BK (Tim Anti-Bullying)",
    shortLabel: "Guru BK",
    description: "Tindak lanjut pengaduan rahasia Safe-School & konseling",
    badgeBg: "#FEE2E2",
    badgeText: "#B91C1C",
  },
  STUDENT: {
    label: "Siswa / Murid",
    shortLabel: "Siswa",
    description: "Absensi wajah, akses modul & tugas, jurnal, & lapor aman",
    badgeBg: "#F1F5F9",
    badgeText: "#334155",
  },
};

export const GENDER_LABELS: Record<Gender, string> = {
  LAKI_LAKI: "Laki-laki",
  PEREMPUAN: "Perempuan",
};

export const ACTIVITY_CATEGORY_LABELS: Record<
  ActivityCategory,
  { label: string; bg: string; text: string }
> = {
  AKADEMIK: { label: "Kegiatan Akademik", bg: "#ECFDF5", text: "#065F46" },
  NON_AKADEMIK: {
    label: "Kegiatan Non-Akademik",
    bg: "#EFF6FF",
    text: "#1D4ED8",
  },
  PRESTASI: { label: "Prestasi", bg: "#FEF3C7", text: "#92400E" },
};

export const RESET_STATUS_LABELS: Record<
  ResetRequestStatus,
  { label: string; bg: string; text: string }
> = {
  PENDING: { label: "Menunggu Persetujuan", bg: "#FEF3C7", text: "#92400E" },
  APPROVED: { label: "Disetujui (Aktif)", bg: "#DCFCE7", text: "#166534" },
  REJECTED: { label: "Ditolak", bg: "#FEE2E2", text: "#B91C1C" },
};

export const CHECK_IN_LABELS: Record<
  CheckInStatus,
  { label: string; bg: string; text: string }
> = {
  TEPAT_WAKTU: { label: "Tepat Waktu", bg: "#DCFCE7", text: "#166534" },
  TERLAMBAT: { label: "Terlambat", bg: "#FEF3C7", text: "#92400E" },
  IZIN: { label: "Izin", bg: "#E0F2FE", text: "#075985" },
  SAKIT: { label: "Sakit", bg: "#F1F5F9", text: "#475569" },
};

export const CHECK_OUT_LABELS: Record<
  CheckOutStatus,
  { label: string; bg: string; text: string }
> = {
  BELUM_PULANG: { label: "Di Sekolah", bg: "#E0F2FE", text: "#0369A1" },
  PULANG_SESUAI_JADWAL: {
    label: "Pulang Sesuai Jadwal",
    bg: "#DCFCE7",
    text: "#166534",
  },
  PULANG_CEPAT: { label: "Pulang Awal / Izin", bg: "#FEF3C7", text: "#92400E" },
};

export const ATTITUDE_LABELS: Record<
  AttitudeLevel,
  { label: string; bg: string; text: string }
> = {
  SANGAT_BAIK: { label: "Sangat Baik", bg: "#DCFCE7", text: "#166534" },
  BAIK: { label: "Baik & Aktif", bg: "#E0F2FE", text: "#075985" },
  PERLU_BIMBINGAN: {
    label: "Perlu Bimbingan",
    bg: "#FEF3C7",
    text: "#92400E",
  },
};

export const CATEGORY_LABELS: Record<BullyingCategory, string> = {
  FISIK: "Perundungan Fisik",
  VERBAL: "Perundungan Verbal / Ejekan",
  SIBER: "Perundungan Siber (Media Sosial)",
  PENGUCILAN: "Pengucilan Sosial",
};

export const URGENCY_LABELS: Record<
  UrgencyLevel,
  { label: string; bg: string; text: string }
> = {
  RENDAH: { label: "Rendah", bg: "#F1F5F9", text: "#475569" },
  SEDANG: { label: "Sedang", bg: "#FEF3C7", text: "#92400E" },
  TINGGI: { label: "Tinggi", bg: "#FFEDD5", text: "#C2410C" },
  DARURAT: { label: "Darurat", bg: "#FEE2E2", text: "#DC2626" },
};

export const REPORT_STATUS_LABELS: Record<
  ReportStatus,
  { label: string; bg: string; text: string }
> = {
  DITERIMA: { label: "Diterima Tim BK", bg: "#FEE2E2", text: "#B91C1C" },
  INVESTIGASI: { label: "Sedang Ditelaah", bg: "#FEF3C7", text: "#92400E" },
  PENDAMPINGAN_BK: {
    label: "Pendampingan BK",
    bg: "#E0F2FE",
    text: "#0369A1",
  },
  SELESAI: { label: "Selesai Ditangani", bg: "#DCFCE7", text: "#166534" },
};
