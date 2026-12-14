export type SchoolLevel = "SD" | "SMP" | "MA" | "SMA";

export type UserRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "KIOSK"
  | "TEACHER"
  | "COUNSELOR"
  | "STUDENT";

export type Gender = "LAKI_LAKI" | "PEREMPUAN";

export type MediaType = "DEFAULT" | "IMAGE" | "VIDEO";

export type ActivityCategory = "AKADEMIK" | "NON_AKADEMIK" | "PRESTASI";

export type ResetRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export type CheckInStatus = "TEPAT_WAKTU" | "TERLAMBAT" | "IZIN" | "SAKIT";

export type CheckOutStatus =
  | "BELUM_PULANG"
  | "PULANG_SESUAI_JADWAL"
  | "PULANG_CEPAT";

export type AttitudeLevel = "SANGAT_BAIK" | "BAIK" | "PERLU_BIMBINGAN";

export type BullyingCategory = "FISIK" | "VERBAL" | "SIBER" | "PENGUCILAN";

export type UrgencyLevel = "RENDAH" | "SEDANG" | "TINGGI" | "DARURAT";

export type ReportStatus =
  | "DITERIMA"
  | "INVESTIGASI"
  | "PENDAMPINGAN_BK"
  | "SELESAI";

export interface School {
  id: string;
  code: string;
  name: string;
  shortName: string;
  level: SchoolLevel;
  nagari: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  address: string;
  motto: string;
  profileSummary?: string;
  locationCoords?: string | null;
  logoUrl?: string | null;
  loginBgUrl?: string | null;
  loginBgType?: MediaType;
  dashboardBgUrl?: string | null;
  dashboardBgType?: MediaType;
  accentColor: string;
  cutoffTime: string; // HH:MM:SS
  dismissalTime: string; // HH:MM:SS
  adminUsername?: string;
}

export interface SchoolActivity {
  id: string;
  schoolId: string;
  category: ActivityCategory;
  title: string;
  description: string;
  eventDate: string;
  location?: string | null;
  photoUrl?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  schoolId: string;
  role: UserRole;
  name: string;
  identifier: string;
  password?: string;
  gender: Gender;
  className?: string | null;
  faceRegistered: boolean;
  facePhotoUrl?: string | null;
  facePhotoLeft?: string | null;
  facePhotoRight?: string | null;
  faceEncoding?: string | null;
  faceDescriptor?: number[] | null;
  faceDescriptors?: number[][] | null;
  faceAngles?: number;
}

export interface StudentRegistrationRequest {
  id: string;
  schoolId: string;
  schoolName?: string;
  fullName: string;
  nisn: string;
  className: string;
  gender: Gender;
  status: ResetRequestStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ResetRequest {
  id: string;
  schoolId: string;
  schoolName?: string;
  userId?: string | null;
  currentIdentifier: string;
  fullName: string;
  requestedUsername?: string | null;
  hasPasswordChange?: boolean;
  requestedPasswordHash?: string | null;
  reason?: string | null;
  status: ResetRequestStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface SystemRelease {
  id: string;
  version: string;
  channel: string;
  releaseNotes: string;
  forceUpdate: boolean;
  publishedBy: string;
  publishedAt: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName?: string;
  studentIdentifier?: string;
  studentGender?: Gender;
  className?: string | null;
  date: string;
  checkInTime?: string | null; // HH:MM:SS
  checkInStatus?: CheckInStatus | null;
  lateSeconds?: number;
  checkOutTime?: string | null; // HH:MM:SS
  checkOutStatus: CheckOutStatus;
  gateLabel: string;
  confidence: number;
  livenessPassed: boolean;
  updatedAt?: string;
}

export interface FaceScanResult {
  outcome:
    | "UNREGISTERED"
    | "ON_TIME"
    | "LATE"
    | "CHECKOUT"
    | "WRONG_PERSON_KNOWN"
    | "WRONG_PERSON_UNKNOWN";
  attendance?: AttendanceRecord | null;
  matchedStudent?: Pick<User, "id" | "name" | "gender" | "className"> | null;
  speechText: string;
  speechGender?: Gender;
  lateSeconds?: number;
  elapsedSeconds?: number;
  matchDistance?: number;
}

export interface Material {
  id: string;
  courseId: string;
  title: string;
  content: string;
  videoUrl?: string | null;
  docUrl?: string | null;
  createdAt: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName?: string;
  studentClassName?: string | null;
  answerText: string;
  attachmentUrl?: string | null;
  photoUrl?: string | null;
  score?: number | null;
  feedback?: string | null;
  submittedAt: string;
  gradedAt?: string | null;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  createdAt: string;
  submissions: Submission[];
}

export interface Course {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName?: string;
  title: string;
  subject: string;
  className: string;
  description: string;
  createdAt: string;
  materials: Material[];
  assignments: Assignment[];
}

export interface DailyLogEntry {
  id: string;
  schoolId: string;
  studentId: string;
  studentName?: string;
  className?: string | null;
  date: string;
  attitude: AttitudeLevel;
  teacherNote: string;
  authorName: string;
  attendance?: AttendanceRecord | null;
  learningActivities?: {
    id: string;
    title: string;
    detail: string;
    time: string;
    score?: number | null;
  }[];
  updatedAt: string;
}

export interface BullyingReport {
  id: string;
  trackingCode: string;
  schoolId: string;
  reporterId?: string | null;
  reporterName?: string | null;
  isAnonymous: boolean;
  category: BullyingCategory;
  location: string;
  urgency: UrgencyLevel;
  chronology: string;
  evidenceUrl?: string | null;
  status: ReportStatus;
  bkNotes?: string | null;
  publicReply?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  mode: "belajar" | "konseling";
}

export type ChatRoomType =
  | "SCHOOL_FORUM"
  | "CLASS_GROUP"
  | "STAFF_ROOM"
  | "CROSS_NAGARI"
  | "DIRECT"
  | "MEETING_CHAT";

export interface RoomChatMessage {
  id: string;
  roomId: string;
  schoolId?: string | null;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  content: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  replyToId?: string | null;
  replyToSender?: string | null;
  replyToPreview?: string | null;
  isPinned: boolean;
  readBy: string[];
  createdAt: string;
}

export interface ChatRoom {
  id: string;
  schoolId?: string | null;
  type: ChatRoomType;
  name: string;
  description?: string | null;
  className?: string | null;
  dmParticipantA?: string | null;
  dmParticipantB?: string | null;
  peerUser?: {
    id: string;
    name: string;
    role: UserRole;
    className?: string | null;
    identifier?: string;
  } | null;
  lastMessage?: {
    content: string;
    senderName: string;
    createdAt: string;
  } | null;
  unreadCount: number;
  pinnedCount?: number;
  updatedAt: string;
}

export type MeetingTarget =
  | "SELURUH_SEKOLAH"
  | "KELAS_TERTENTU"
  | "RAPAT_PIMPINAN"
  | "LINTAS_NAGARI";

export type MeetingStatus = "LIVE" | "SCHEDULED" | "ENDED";

export interface MeetingParticipant {
  id: string;
  roomId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  isMuted: boolean;
  isCameraOff: boolean;
  isHandRaised: boolean;
  isScreenSharing: boolean;
  joinedAt: string;
  lastSeenAt: string;
}

export interface MeetingRoom {
  id: string;
  schoolId: string;
  schoolName?: string;
  code: string;
  title: string;
  description?: string | null;
  targetAudience: MeetingTarget;
  targetClass?: string | null;
  hostId: string;
  hostName: string;
  status: MeetingStatus;
  scheduledAt?: string | null;
  startedAt: string;
  endedAt?: string | null;
  createdAt: string;
  participants: MeetingParticipant[];
}
