import {
  SEED_SCHOOLS,
  buildSeedActivities,
  buildSeedAttendances,
  buildSeedBullyingReports,
  buildSeedCourses,
  buildSeedDailyLogs,
  buildSeedResetRequests,
  buildSeedSystemRelease,
  buildSeedUsers,
  getCurrentWibTimeSeconds,
  getTodayWibDate,
} from "@/constants/seed-data";
import type {
  ActivityCategory,
  AttendanceRecord,
  AttitudeLevel,
  BullyingCategory,
  BullyingReport,
  ChatRoom,
  ChatRoomType,
  CheckInStatus,
  CheckOutStatus,
  Course,
  DailyLogEntry,
  FaceScanResult,
  Gender,
  MediaType,
  MeetingParticipant,
  MeetingRoom,
  MeetingStatus,
  MeetingTarget,
  ReportStatus,
  ResetRequest,
  ResetRequestStatus,
  RoomChatMessage,
  School,
  SchoolActivity,
  SchoolLevel,
  StudentRegistrationRequest,
  Submission,
  SystemRelease,
  UrgencyLevel,
  User,
  UserRole,
} from "@/types";
import { getPrisma } from "./prisma";
import {
  FACE_ATTENDANCE_THRESHOLD,
  FACE_DUPLICATE_THRESHOLD,
  computeFaceSignature,
  computeMinDescriptorDistance,
  computeMinMatrixDistance,
  hashPassword,
  normalizeTimeToSeconds,
  parseFaceDescriptor,
  parseFaceDescriptors,
  sanitizeInput,
  sanitizeMediaUrl,
  signSessionToken,
  verifyPassword,
} from "./security";

interface StoredStudentRegRequest extends StudentRegistrationRequest {
  passwordHash?: string;
}

interface StoredChatRoom extends Omit<ChatRoom, "lastMessage" | "unreadCount" | "peerUser"> {}

interface MemoryStore {
  schools: School[];
  activities: SchoolActivity[];
  users: User[];
  attendances: AttendanceRecord[];
  courses: Course[];
  dailyLogs: DailyLogEntry[];
  bullyingReports: BullyingReport[];
  resetRequests: ResetRequest[];
  studentRegRequests: StoredStudentRegRequest[];
  releases: SystemRelease[];
  chatRooms: StoredChatRoom[];
  chatMessages: RoomChatMessage[];
  meetingRooms: MeetingRoom[];
}

const globalForStore = globalThis as unknown as {
  __edukotoMemStoreV2?: MemoryStore;
};

function getMemStore(): MemoryStore {
  if (!globalForStore.__edukotoMemStoreV2) {
    const rawUsers = buildSeedUsers();
    const hashedUsers = rawUsers.map((u) => ({
      ...u,
      password: hashPassword(u.password || "edukoto123"),
    }));
    globalForStore.__edukotoMemStoreV2 = {
      schools: SEED_SCHOOLS.map((s) => ({ ...s })),
      activities: buildSeedActivities(),
      users: hashedUsers,
      attendances: buildSeedAttendances(hashedUsers),
      courses: buildSeedCourses(hashedUsers),
      dailyLogs: buildSeedDailyLogs(hashedUsers),
      bullyingReports: buildSeedBullyingReports(hashedUsers),
      resetRequests: buildSeedResetRequests(),
      studentRegRequests: [],
      releases: [buildSeedSystemRelease()],
      chatRooms: [],
      chatMessages: [],
      meetingRooms: [],
    };
  }
  if (!globalForStore.__edukotoMemStoreV2.chatRooms) {
    globalForStore.__edukotoMemStoreV2.chatRooms = [];
  }
  if (!globalForStore.__edukotoMemStoreV2.chatMessages) {
    globalForStore.__edukotoMemStoreV2.chatMessages = [];
  }
  if (!globalForStore.__edukotoMemStoreV2.meetingRooms) {
    globalForStore.__edukotoMemStoreV2.meetingRooms = [];
  }
  return globalForStore.__edukotoMemStoreV2;
}

function sanitizeUser(u: User): User {
  const { password: _pw, ...safe } = u;
  return safe;
}

function evaluatePunctuality(
  scanTimeStr: string,
  cutoffTimeStr: string
): {
  formattedTime: string;
  status: CheckInStatus;
  lateSeconds: number;
} {
  const scan = normalizeTimeToSeconds(scanTimeStr);
  const cutoff = normalizeTimeToSeconds(cutoffTimeStr);
  const diff = scan.seconds - cutoff.seconds;
  // Strictly late even if 1 second past cutoff (diff >= 1)
  if (diff > 0) {
    return {
      formattedTime: scan.formatted,
      status: "TERLAMBAT",
      lateSeconds: diff,
    };
  }
  return {
    formattedTime: scan.formatted,
    status: "TEPAT_WAKTU",
    lateSeconds: 0,
  };
}

function computeCheckOutStatus(
  timeStr: string,
  dismissalStr: string
): CheckOutStatus {
  const scan = normalizeTimeToSeconds(timeStr);
  const dismissal = normalizeTimeToSeconds(dismissalStr);
  return scan.seconds >= dismissal.seconds
    ? "PULANG_SESUAI_JADWAL"
    : "PULANG_CEPAT";
}

function maskBullyingReport(r: BullyingReport): BullyingReport {
  if (r.isAnonymous) {
    return {
      ...r,
      reporterId: null,
      reporterName: "Pelapor Anonim (Dilindungi)",
    };
  }
  return r;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

function deriveAdminUsername(schoolName: string): string {
  const clean = schoolName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 18);
  return clean || `sch${Date.now().toString(36).slice(-4)}`;
}

// ---------- SCHOOLS (FULL CRUD) ----------
export async function listSchools(): Promise<School[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.school.findMany({
        orderBy: { code: "asc" },
        include: {
          users: {
            where: { role: "ADMIN" },
            take: 1,
            select: { identifier: true },
          },
        },
      });
      if (rows.length > 0) {
        return rows.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          shortName: r.shortName,
          level: r.level,
          nagari: r.nagari,
          kecamatan: r.kecamatan,
          kabupaten: r.kabupaten,
          provinsi: r.provinsi,
          address: r.address,
          motto: r.motto,
          profileSummary: r.profileSummary,
          locationCoords: r.locationCoords,
          logoUrl: r.logoUrl,
          loginBgUrl: r.loginBgUrl,
          loginBgType: r.loginBgType,
          dashboardBgUrl: r.dashboardBgUrl,
          dashboardBgType: r.dashboardBgType,
          accentColor: r.accentColor,
          cutoffTime: r.cutoffTime,
          dismissalTime: r.dismissalTime,
          adminUsername: r.users[0]?.identifier,
        }));
      }
    } catch (e) {
      console.warn("Prisma listSchools fallback:", e);
    }
  }
  return getMemStore().schools;
}

export async function getSchoolById(id: string): Promise<School | null> {
  const schools = await listSchools();
  return schools.find((s) => s.id === id) ?? null;
}

export async function createSchool(input: {
  name: string;
  shortName?: string;
  level: SchoolLevel;
  nagari: string;
  address?: string;
  motto?: string;
  profileSummary?: string;
  cutoffTime?: string;
  dismissalTime?: string;
  adminUsername?: string;
}): Promise<{ school: School; adminUsername: string }> {
  const name = sanitizeInput(input.name, 140);
  const shortName = sanitizeInput(input.shortName || name, 80);
  const nagari = sanitizeInput(input.nagari, 100);
  const address = sanitizeInput(
    input.address || `${nagari}, Kec. IV Koto, Kab. Agam`,
    240
  );
  const motto = sanitizeInput(
    input.motto || "Berilmu, Berkarakter, dan Berbudaya Minangkabau",
    200
  );
  const profileSummary = sanitizeInput(input.profileSummary || "", 600);
  const cutoffTime = normalizeTimeToSeconds(input.cutoffTime || "07:30:00").formatted;
  const dismissalTime = normalizeTimeToSeconds(
    input.dismissalTime || "13:00:00"
  ).formatted;
  const adminUsername = sanitizeInput(
    input.adminUsername || deriveAdminUsername(shortName),
    40
  ).toLowerCase();
  const code = `${adminUsername.toUpperCase().slice(0, 10)}-${Math.floor(
    10 + Math.random() * 89
  )}`;
  const adminPasswordHash = hashPassword("kknugm2027*");

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.school.create({
        data: {
          code,
          name,
          shortName,
          level: input.level,
          nagari,
          address,
          motto,
          profileSummary,
          cutoffTime,
          dismissalTime,
        },
      });
      await prisma.user.create({
        data: {
          schoolId: created.id,
          role: "ADMIN",
          name: `Admin ${shortName}`,
          identifier: adminUsername,
          password: adminPasswordHash,
          gender: "LAKI_LAKI",
          className: "Kepala Sekolah & Tata Usaha",
          faceRegistered: false,
        },
      });
      return {
        adminUsername,
        school: {
          id: created.id,
          code: created.code,
          name: created.name,
          shortName: created.shortName,
          level: created.level,
          nagari: created.nagari,
          kecamatan: created.kecamatan,
          kabupaten: created.kabupaten,
          provinsi: created.provinsi,
          address: created.address,
          motto: created.motto,
          profileSummary: created.profileSummary,
          locationCoords: created.locationCoords,
          logoUrl: created.logoUrl,
          loginBgUrl: created.loginBgUrl,
          loginBgType: created.loginBgType,
          dashboardBgUrl: created.dashboardBgUrl,
          dashboardBgType: created.dashboardBgType,
          accentColor: created.accentColor,
          cutoffTime: created.cutoffTime,
          dismissalTime: created.dismissalTime,
          adminUsername,
        },
      };
    } catch (e) {
      console.warn("Prisma createSchool fallback:", e);
    }
  }

  const store = getMemStore();
  const school: School = {
    id: generateId("sch"),
    code,
    name,
    shortName,
    level: input.level,
    nagari,
    kecamatan: "IV Koto",
    kabupaten: "Agam",
    provinsi: "Sumatera Barat",
    address,
    motto,
    profileSummary,
    locationCoords: null,
    logoUrl: null,
    loginBgUrl: null,
    loginBgType: "DEFAULT",
    dashboardBgUrl: null,
    dashboardBgType: "DEFAULT",
    accentColor: "#065F46",
    cutoffTime,
    dismissalTime,
    adminUsername,
  };
  store.schools.push(school);
  store.users.push({
    id: generateId("usr-adm"),
    schoolId: school.id,
    role: "ADMIN",
    name: `Admin ${shortName}`,
    identifier: adminUsername,
    password: adminPasswordHash,
    gender: "LAKI_LAKI",
    className: "Kepala Sekolah & Tata Usaha",
    faceRegistered: false,
    faceAngles: 0,
  });
  return { school, adminUsername };
}

export async function updateSchool(
  id: string,
  patch: Partial<
    Pick<
      School,
      | "name"
      | "shortName"
      | "level"
      | "nagari"
      | "address"
      | "motto"
      | "profileSummary"
      | "locationCoords"
      | "logoUrl"
      | "loginBgUrl"
      | "loginBgType"
      | "dashboardBgUrl"
      | "dashboardBgType"
      | "accentColor"
      | "cutoffTime"
      | "dismissalTime"
    >
  >
): Promise<School | null> {
  const cleanPatch: Partial<School> = {
    ...(patch.name !== undefined ? { name: sanitizeInput(patch.name, 140) } : {}),
    ...(patch.shortName !== undefined
      ? { shortName: sanitizeInput(patch.shortName, 80) }
      : {}),
    ...(patch.level !== undefined ? { level: patch.level } : {}),
    ...(patch.nagari !== undefined
      ? { nagari: sanitizeInput(patch.nagari, 100) }
      : {}),
    ...(patch.address !== undefined
      ? { address: sanitizeInput(patch.address, 240) }
      : {}),
    ...(patch.motto !== undefined
      ? { motto: sanitizeInput(patch.motto, 200) }
      : {}),
    ...(patch.profileSummary !== undefined
      ? { profileSummary: sanitizeInput(patch.profileSummary, 800) }
      : {}),
    ...(patch.locationCoords !== undefined
      ? { locationCoords: patch.locationCoords ? sanitizeInput(patch.locationCoords, 60) : null }
      : {}),
    ...(patch.logoUrl !== undefined
      ? { logoUrl: patch.logoUrl ? sanitizeMediaUrl(patch.logoUrl) : null }
      : {}),
    ...(patch.loginBgUrl !== undefined
      ? {
          loginBgUrl: patch.loginBgUrl
            ? sanitizeMediaUrl(patch.loginBgUrl)
            : null,
        }
      : {}),
    ...(patch.loginBgType !== undefined
      ? { loginBgType: patch.loginBgType as MediaType }
      : {}),
    ...(patch.dashboardBgUrl !== undefined
      ? {
          dashboardBgUrl: patch.dashboardBgUrl
            ? sanitizeMediaUrl(patch.dashboardBgUrl)
            : null,
        }
      : {}),
    ...(patch.dashboardBgType !== undefined
      ? { dashboardBgType: patch.dashboardBgType as MediaType }
      : {}),
    ...(patch.accentColor !== undefined
      ? { accentColor: sanitizeInput(patch.accentColor, 20) }
      : {}),
    ...(patch.cutoffTime !== undefined
      ? { cutoffTime: normalizeTimeToSeconds(patch.cutoffTime).formatted }
      : {}),
    ...(patch.dismissalTime !== undefined
      ? { dismissalTime: normalizeTimeToSeconds(patch.dismissalTime).formatted }
      : {}),
  };

  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.school.update({
        where: { id },
        data: cleanPatch as Record<string, unknown>,
      });
      return {
        id: updated.id,
        code: updated.code,
        name: updated.name,
        shortName: updated.shortName,
        level: updated.level,
        nagari: updated.nagari,
        kecamatan: updated.kecamatan,
        kabupaten: updated.kabupaten,
        provinsi: updated.provinsi,
        address: updated.address,
        motto: updated.motto,
        profileSummary: updated.profileSummary,
        locationCoords: updated.locationCoords,
        logoUrl: updated.logoUrl,
        loginBgUrl: updated.loginBgUrl,
        loginBgType: updated.loginBgType,
        dashboardBgUrl: updated.dashboardBgUrl,
        dashboardBgType: updated.dashboardBgType,
        accentColor: updated.accentColor,
        cutoffTime: updated.cutoffTime,
        dismissalTime: updated.dismissalTime,
      };
    } catch (e) {
      console.warn("Prisma updateSchool fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.schools.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  store.schools[idx] = { ...store.schools[idx], ...cleanPatch };
  return store.schools[idx];
}

export async function deleteSchool(id: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.school.delete({ where: { id } });
      return true;
    } catch (e) {
      console.warn("Prisma deleteSchool fallback:", e);
    }
  }
  const store = getMemStore();
  if (store.schools.length <= 1) return false;
  const before = store.schools.length;
  store.schools = store.schools.filter((s) => s.id !== id);
  store.users = store.users.filter((u) => u.schoolId !== id || u.role === "SUPER_ADMIN");
  store.activities = store.activities.filter((a) => a.schoolId !== id);
  return store.schools.length < before;
}

// ---------- SCHOOL ACTIVITIES (AKADEMIK, NON_AKADEMIK, PRESTASI) ----------
export async function listSchoolActivities(
  schoolId: string
): Promise<SchoolActivity[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const schoolExists = await prisma.school.findUnique({
        where: { id: schoolId },
        select: { id: true },
      });
      if (schoolExists) {
        const rows = await prisma.schoolActivity.findMany({
          where: { schoolId },
          orderBy: { createdAt: "desc" },
        });
        return rows.map((r) => ({
          id: r.id,
          schoolId: r.schoolId,
          category: r.category,
          title: r.title,
          description: r.description,
          eventDate: r.eventDate,
          location: r.location,
          photoUrl: r.photoUrl,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        }));
      }
    } catch (e) {
      console.warn("Prisma listSchoolActivities fallback:", e);
    }
  }
  return getMemStore()
    .activities.filter((a) => a.schoolId === schoolId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createSchoolActivity(input: {
  schoolId: string;
  category: ActivityCategory;
  title: string;
  description: string;
  eventDate?: string;
  location?: string;
  photoUrl?: string | null;
}): Promise<SchoolActivity> {
  const title = sanitizeInput(input.title, 160);
  const description = sanitizeInput(input.description, 1000);
  const eventDate = sanitizeInput(input.eventDate || getTodayWibDate(), 20);
  const location = input.location ? sanitizeInput(input.location, 140) : null;
  const photoUrl = input.photoUrl ? sanitizeMediaUrl(input.photoUrl) : null;

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.schoolActivity.create({
        data: {
          schoolId: input.schoolId,
          category: input.category,
          title,
          description,
          eventDate,
          location,
          photoUrl,
        },
      });
      return {
        id: created.id,
        schoolId: created.schoolId,
        category: created.category,
        title: created.title,
        description: created.description,
        eventDate: created.eventDate,
        location: created.location,
        photoUrl: created.photoUrl,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma createSchoolActivity fallback:", e);
    }
  }

  const item: SchoolActivity = {
    id: generateId("act"),
    schoolId: input.schoolId,
    category: input.category,
    title,
    description,
    eventDate,
    location,
    photoUrl,
    createdAt: new Date().toISOString(),
  };
  getMemStore().activities.unshift(item);
  return item;
}

export async function updateSchoolActivity(
  id: string,
  patch: Partial<
    Pick<
      SchoolActivity,
      "category" | "title" | "description" | "eventDate" | "location" | "photoUrl"
    >
  >
): Promise<SchoolActivity | null> {
  const clean = {
    ...(patch.category ? { category: patch.category } : {}),
    ...(patch.title !== undefined ? { title: sanitizeInput(patch.title, 160) } : {}),
    ...(patch.description !== undefined
      ? { description: sanitizeInput(patch.description, 1000) }
      : {}),
    ...(patch.eventDate !== undefined
      ? { eventDate: sanitizeInput(patch.eventDate, 20) }
      : {}),
    ...(patch.location !== undefined
      ? { location: patch.location ? sanitizeInput(patch.location, 140) : null }
      : {}),
    ...(patch.photoUrl !== undefined
      ? { photoUrl: patch.photoUrl ? sanitizeMediaUrl(patch.photoUrl) : null }
      : {}),
  };

  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.schoolActivity.update({
        where: { id },
        data: clean,
      });
      return {
        id: updated.id,
        schoolId: updated.schoolId,
        category: updated.category,
        title: updated.title,
        description: updated.description,
        eventDate: updated.eventDate,
        location: updated.location,
        photoUrl: updated.photoUrl,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma updateSchoolActivity fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.activities.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  store.activities[idx] = {
    ...store.activities[idx],
    ...clean,
    updatedAt: new Date().toISOString(),
  };
  return store.activities[idx];
}

export async function deleteSchoolActivity(id: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.schoolActivity.delete({ where: { id } });
      return true;
    } catch (e) {
      console.warn("Prisma deleteSchoolActivity fallback:", e);
    }
  }
  const store = getMemStore();
  const before = store.activities.length;
  store.activities = store.activities.filter((a) => a.id !== id);
  return store.activities.length < before;
}

// ---------- AUTH & USERS ----------
export async function loginUser(params: {
  schoolId: string;
  identifier?: string;
  password?: string;
  demoRole?: UserRole;
}): Promise<{ user: User; school: School; token: string } | null> {
  const schools = await listSchools();
  const selectedSchool =
    schools.find((s) => s.id === params.schoolId) || schools[0];
  if (!selectedSchool) return null;

  const identifierClean = params.identifier?.trim().toLowerCase() || "";

  const prisma = getPrisma();
  if (prisma) {
    try {
      let row = null;
      if (params.demoRole === "SUPER_ADMIN") {
        row = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" } });
      } else if (params.demoRole) {
        row = await prisma.user.findFirst({
          where: { schoolId: selectedSchool.id, role: params.demoRole },
        });
      } else if (identifierClean) {
        // Super Admin 'ivkoto' can log in from any selected school!
        row = await prisma.user.findFirst({
          where: {
            OR: [
              { identifier: identifierClean, role: "SUPER_ADMIN" },
              {
                schoolId: selectedSchool.id,
                identifier: { equals: identifierClean, mode: "insensitive" },
              },
            ],
          },
        });
        if (!row) {
          // Also allow logging in with exact school admin username even if a different school card was highlighted
          const globalMatch = await prisma.user.findFirst({
            where: {
              identifier: { equals: identifierClean, mode: "insensitive" },
            },
          });
          row = globalMatch;
        }
        if (row && !verifyPassword(params.password || "", row.password)) {
          return null;
        }
      }

      if (row) {
        const targetSchool =
          row.role === "SUPER_ADMIN"
            ? selectedSchool
            : schools.find((s) => s.id === row.schoolId) || selectedSchool;
        const safeUser: User = {
          id: row.id,
          schoolId: targetSchool.id,
          role: row.role,
          name: row.name,
          identifier: row.identifier,
          gender: row.gender,
          className: row.className,
          faceRegistered: row.faceRegistered,
          facePhotoUrl: row.facePhotoUrl,
          facePhotoLeft: row.facePhotoLeft,
          facePhotoRight: row.facePhotoRight,
          faceEncoding: row.faceEncoding,
          faceDescriptor: parseFaceDescriptor(row.faceDescriptor),
          faceDescriptors: parseFaceDescriptors(row.faceDescriptor),
          faceAngles: row.faceAngles,
        };
        const token = signSessionToken({
          userId: safeUser.id,
          role: safeUser.role,
          schoolId: targetSchool.id,
          name: safeUser.name,
        });
        return { user: safeUser, school: targetSchool, token };
      }
    } catch (e) {
      console.warn("Prisma login fallback:", e);
    }
  }

  const store = getMemStore();
  let user: User | undefined;
  if (params.demoRole === "SUPER_ADMIN") {
    user = store.users.find((u) => u.role === "SUPER_ADMIN");
  } else if (params.demoRole) {
    user = store.users.find(
      (u) => u.schoolId === selectedSchool.id && u.role === params.demoRole
    );
  } else if (identifierClean) {
    user =
      store.users.find(
        (u) =>
          u.role === "SUPER_ADMIN" &&
          u.identifier.toLowerCase() === identifierClean
      ) ||
      store.users.find(
        (u) =>
          u.schoolId === selectedSchool.id &&
          u.identifier.toLowerCase() === identifierClean
      ) ||
      store.users.find(
        (u) => u.identifier.toLowerCase() === identifierClean
      );

    if (user && !verifyPassword(params.password || "", user.password || "")) {
      return null;
    }
  }

  if (!user) return null;
  const targetSchool =
    user.role === "SUPER_ADMIN"
      ? selectedSchool
      : schools.find((s) => s.id === user.schoolId) || selectedSchool;

  const safeUser = { ...sanitizeUser(user), schoolId: targetSchool.id };
  const token = signSessionToken({
    userId: safeUser.id,
    role: safeUser.role,
    schoolId: targetSchool.id,
    name: safeUser.name,
  });
  return { user: safeUser, school: targetSchool, token };
}

export async function listUsers(
  schoolId: string,
  role?: UserRole
): Promise<User[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const schoolExists = await prisma.school.findUnique({
        where: { id: schoolId },
        select: { id: true },
      });
      if (schoolExists) {
        const rows = await prisma.user.findMany({
          where: {
            schoolId,
            ...(role ? { role } : {}),
          },
          orderBy: [{ role: "asc" }, { name: "asc" }],
        });
        return rows.map((r) => ({
          id: r.id,
          schoolId: r.schoolId,
          role: r.role,
          name: r.name,
          identifier: r.identifier,
          gender: r.gender,
          className: r.className,
          faceRegistered: r.faceRegistered,
          facePhotoUrl: r.facePhotoUrl,
          facePhotoLeft: r.facePhotoLeft,
          facePhotoRight: r.facePhotoRight,
          faceEncoding: r.faceEncoding,
          faceDescriptor: parseFaceDescriptor(r.faceDescriptor),
          faceDescriptors: parseFaceDescriptors(r.faceDescriptor),
          faceAngles: r.faceAngles,
        }));
      }
    } catch (e) {
      console.warn("Prisma listUsers fallback:", e);
    }
  }

  return getMemStore()
    .users.filter((u) => u.schoolId === schoolId && (!role || u.role === role))
    .map(sanitizeUser);
}

export async function createUser(input: {
  schoolId: string;
  role: UserRole;
  name: string;
  identifier: string;
  password?: string;
  gender?: Gender;
  className?: string;
  faceRegistered?: boolean;
  facePhotoUrl?: string;
  facePhotoLeft?: string;
  facePhotoRight?: string;
  faceSignature?: string;
  faceDescriptor?: number[] | null;
  faceDescriptors?: number[][] | null;
  faceAngles?: number;
}): Promise<User> {
  const name = sanitizeInput(input.name, 120);
  const identifier = sanitizeInput(input.identifier, 60);
  const className = input.className ? sanitizeInput(input.className, 60) : null;
  const gender: Gender = input.gender === "PEREMPUAN" ? "PEREMPUAN" : "LAKI_LAKI";
  const passwordHash = hashPassword(input.password || "edukoto123");
  const parsedDescriptors = parseFaceDescriptors(
    input.faceDescriptors ?? input.faceDescriptor
  );
  const parsedDescriptor = parsedDescriptors?.[0] ?? null;

  // Validate 1 Face = 1 Account anti-duplication across 3 angle vectors (threshold < 0.44)
  let faceEncoding: string | null = null;
  if (input.faceRegistered) {
    faceEncoding = input.faceSignature
      ? input.faceSignature.startsWith("BIO-IVK-")
        ? input.faceSignature
        : computeFaceSignature(input.faceSignature)
      : parsedDescriptor
      ? computeFaceSignature(parsedDescriptor.map((n) => n.toFixed(3)).join(","))
      : computeFaceSignature(
          `${identifier}-${input.facePhotoUrl?.slice(0, 64) || Date.now()}`
        );

    const dup = await findUserByBiometricMatch(
      parsedDescriptors,
      faceEncoding,
      undefined,
      undefined,
      FACE_DUPLICATE_THRESHOLD
    );
    if (dup) {
      throw new Error(
        `DUPLICATE_FACE: Wajah ini sudah terdaftar atas nama ${dup.name} (${dup.identifier}). Satu wajah hanya boleh untuk satu akun!`
      );
    }
  }

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.user.create({
        data: {
          schoolId: input.schoolId,
          role: input.role,
          name,
          identifier,
          password: passwordHash,
          gender,
          className,
          faceRegistered: Boolean(input.faceRegistered),
          facePhotoUrl: sanitizeMediaUrl(input.facePhotoUrl),
          facePhotoLeft: sanitizeMediaUrl(input.facePhotoLeft),
          facePhotoRight: sanitizeMediaUrl(input.facePhotoRight),
          faceEncoding,
          faceDescriptor: parsedDescriptors
            ? JSON.stringify(parsedDescriptors)
            : null,
          faceAngles: input.faceAngles ?? (input.faceRegistered ? 3 : 0),
        },
      });
      return {
        id: created.id,
        schoolId: created.schoolId,
        role: created.role,
        name: created.name,
        identifier: created.identifier,
        gender: created.gender,
        className: created.className,
        faceRegistered: created.faceRegistered,
        facePhotoUrl: created.facePhotoUrl,
        facePhotoLeft: created.facePhotoLeft,
        facePhotoRight: created.facePhotoRight,
        faceEncoding: created.faceEncoding,
        faceDescriptor: parseFaceDescriptor(created.faceDescriptor),
        faceDescriptors: parseFaceDescriptors(created.faceDescriptor),
        faceAngles: created.faceAngles,
      };
    } catch (e) {
      console.warn("Prisma createUser fallback:", e);
    }
  }

  const newUser: User = {
    id: generateId("usr"),
    schoolId: input.schoolId,
    role: input.role,
    name,
    identifier,
    password: passwordHash,
    gender,
    className,
    faceRegistered: Boolean(input.faceRegistered),
    facePhotoUrl: sanitizeMediaUrl(input.facePhotoUrl),
    facePhotoLeft: sanitizeMediaUrl(input.facePhotoLeft),
    facePhotoRight: sanitizeMediaUrl(input.facePhotoRight),
    faceEncoding,
    faceDescriptor: parsedDescriptor,
    faceDescriptors: parsedDescriptors,
    faceAngles: input.faceAngles ?? (input.faceRegistered ? 3 : 0),
  };
  getMemStore().users.push(newUser);
  return sanitizeUser(newUser);
}

export async function updateUser(
  id: string,
  patch: Partial<Pick<User, "name" | "identifier" | "gender" | "className">>
): Promise<User | null> {
  const clean = {
    ...(patch.name !== undefined ? { name: sanitizeInput(patch.name, 120) } : {}),
    ...(patch.identifier !== undefined
      ? { identifier: sanitizeInput(patch.identifier, 60) }
      : {}),
    ...(patch.gender !== undefined ? { gender: patch.gender } : {}),
    ...(patch.className !== undefined
      ? { className: patch.className ? sanitizeInput(patch.className, 60) : null }
      : {}),
  };

  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.user.update({
        where: { id },
        data: clean,
      });
      return {
        id: updated.id,
        schoolId: updated.schoolId,
        role: updated.role,
        name: updated.name,
        identifier: updated.identifier,
        gender: updated.gender,
        className: updated.className,
        faceRegistered: updated.faceRegistered,
        facePhotoUrl: updated.facePhotoUrl,
        facePhotoLeft: updated.facePhotoLeft,
        facePhotoRight: updated.facePhotoRight,
        faceEncoding: updated.faceEncoding,
        faceDescriptor: parseFaceDescriptor(updated.faceDescriptor),
        faceAngles: updated.faceAngles,
      };
    } catch (e) {
      console.warn("Prisma updateUser fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  store.users[idx] = { ...store.users[idx], ...clean };
  return sanitizeUser(store.users[idx]);
}

export async function deleteUser(id: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.user.delete({ where: { id } });
      return true;
    } catch (e) {
      console.warn("Prisma deleteUser fallback:", e);
    }
  }
  const store = getMemStore();
  const before = store.users.length;
  store.users = store.users.filter((u) => u.id !== id);
  return store.users.length < before;
}

async function findUserByBiometricMatch(
  candidateVectors?: number[][] | null,
  encoding?: string | null,
  excludeUserId?: string,
  onlySchoolId?: string,
  threshold = FACE_ATTENDANCE_THRESHOLD
): Promise<User | null> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const candidates = await prisma.user.findMany({
        where: {
          faceRegistered: true,
          ...(onlySchoolId ? { schoolId: onlySchoolId } : {}),
          ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}),
        },
      });

      if (encoding) {
        const exact = candidates.find((u) => u.faceEncoding === encoding);
        if (exact) {
          return {
            id: exact.id,
            schoolId: exact.schoolId,
            role: exact.role,
            name: exact.name,
            identifier: exact.identifier,
            gender: exact.gender,
            className: exact.className,
            faceRegistered: exact.faceRegistered,
            faceEncoding: exact.faceEncoding,
            faceDescriptor: parseFaceDescriptor(exact.faceDescriptor),
            faceDescriptors: parseFaceDescriptors(exact.faceDescriptor),
            faceAngles: exact.faceAngles,
          };
        }
      }

      if (candidateVectors && candidateVectors.length > 0) {
        let bestUser: (typeof candidates)[number] | null = null;
        let bestDist = threshold;
        for (const cand of candidates) {
          const storedVecs = parseFaceDescriptors(cand.faceDescriptor);
          if (!storedVecs) continue;
          const dist =
            candidateVectors.length === 1
              ? computeMinDescriptorDistance(candidateVectors[0], storedVecs)
              : computeMinMatrixDistance(candidateVectors, storedVecs);
          if (dist < bestDist) {
            bestDist = dist;
            bestUser = cand;
          }
        }
        if (bestUser) {
          return {
            id: bestUser.id,
            schoolId: bestUser.schoolId,
            role: bestUser.role,
            name: bestUser.name,
            identifier: bestUser.identifier,
            gender: bestUser.gender,
            className: bestUser.className,
            faceRegistered: bestUser.faceRegistered,
            faceEncoding: bestUser.faceEncoding,
            faceDescriptor: parseFaceDescriptor(bestUser.faceDescriptor),
            faceDescriptors: parseFaceDescriptors(bestUser.faceDescriptor),
            faceAngles: bestUser.faceAngles,
          };
        }
      }
      return null;
    } catch (e) {
      console.warn("Prisma findUserByBiometricMatch fallback:", e);
    }
  }

  const memCandidates = getMemStore().users.filter(
    (u) =>
      u.faceRegistered &&
      (!onlySchoolId || u.schoolId === onlySchoolId) &&
      u.id !== excludeUserId
  );

  if (encoding) {
    const exact = memCandidates.find((u) => u.faceEncoding === encoding);
    if (exact) return sanitizeUser(exact);
  }

  if (candidateVectors && candidateVectors.length > 0) {
    let best: User | null = null;
    let bestDist = threshold;
    for (const cand of memCandidates) {
      const storedVecs =
        cand.faceDescriptors ||
        (cand.faceDescriptor ? [cand.faceDescriptor] : null);
      if (!storedVecs) continue;
      const dist =
        candidateVectors.length === 1
          ? computeMinDescriptorDistance(candidateVectors[0], storedVecs)
          : computeMinMatrixDistance(candidateVectors, storedVecs);
      if (dist < bestDist) {
        bestDist = dist;
        best = cand;
      }
    }
    if (best) return sanitizeUser(best);
  }

  return null;
}

/**
 * 3-Angle Multi-Vector Biometric Face Registration ([vecDepan, vecKiri, vecKanan])
 * with 1 Face = 1 Account anti-duplication guard (threshold < 0.44).
 */
export async function registerStudentFace(params: {
  studentId: string;
  photoFrontUrl?: string;
  photoLeftUrl?: string;
  photoRightUrl?: string;
  faceSignature?: string;
  faceDescriptor?: number[] | null;
  faceDescriptors?: number[][] | null;
  anglesCompleted?: number;
}): Promise<User | null> {
  const angles = params.anglesCompleted ?? 3;
  if (angles < 3) {
    throw new Error(
      "Pendaftaran wajah membutuhkan 3 sudut pemindaian lengkap: Depan, Menengok Kiri, dan Menengok Kanan."
    );
  }

  const parsedDescriptors = parseFaceDescriptors(
    params.faceDescriptors ?? params.faceDescriptor
  );
  const parsedDescriptor = parsedDescriptors?.[0] ?? null;
  const encoding = params.faceSignature
    ? params.faceSignature.startsWith("BIO-IVK-")
      ? params.faceSignature
      : computeFaceSignature(params.faceSignature)
    : parsedDescriptor
    ? computeFaceSignature(parsedDescriptor.map((n) => n.toFixed(3)).join(","))
    : computeFaceSignature(
        `${params.studentId}-${params.photoFrontUrl?.slice(0, 64) || Date.now()}`
      );

  // Check across ALL accounts in database for duplicate face (multi-angle Euclidean distance < 0.44)
  const duplicateOwner = await findUserByBiometricMatch(
    parsedDescriptors,
    encoding,
    params.studentId,
    undefined,
    FACE_DUPLICATE_THRESHOLD
  );
  if (duplicateOwner) {
    throw new Error(
      `DUPLICATE_FACE: Wajah ini sudah terdaftar atas nama ${duplicateOwner.name} (${duplicateOwner.identifier}). Satu wajah hanya boleh untuk satu akun!`
    );
  }

  const cleanFront = sanitizeMediaUrl(params.photoFrontUrl);
  const cleanLeft = sanitizeMediaUrl(params.photoLeftUrl);
  const cleanRight = sanitizeMediaUrl(params.photoRightUrl);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.user.update({
        where: { id: params.studentId },
        data: {
          faceRegistered: true,
          ...(cleanFront ? { facePhotoUrl: cleanFront } : {}),
          ...(cleanLeft ? { facePhotoLeft: cleanLeft } : {}),
          ...(cleanRight ? { facePhotoRight: cleanRight } : {}),
          faceEncoding: encoding,
          faceDescriptor: parsedDescriptors
            ? JSON.stringify(parsedDescriptors)
            : null,
          faceAngles: 3,
        },
      });
      return {
        id: updated.id,
        schoolId: updated.schoolId,
        role: updated.role,
        name: updated.name,
        identifier: updated.identifier,
        gender: updated.gender,
        className: updated.className,
        faceRegistered: updated.faceRegistered,
        facePhotoUrl: updated.facePhotoUrl,
        facePhotoLeft: updated.facePhotoLeft,
        facePhotoRight: updated.facePhotoRight,
        faceEncoding: updated.faceEncoding,
        faceDescriptor: parseFaceDescriptor(updated.faceDescriptor),
        faceDescriptors: parseFaceDescriptors(updated.faceDescriptor),
        faceAngles: updated.faceAngles,
      };
    } catch (e) {
      console.warn("Prisma registerStudentFace fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.users.findIndex((u) => u.id === params.studentId);
  if (idx === -1) return null;
  store.users[idx] = {
    ...store.users[idx],
    faceRegistered: true,
    facePhotoUrl:
      cleanFront ?? store.users[idx].facePhotoUrl ?? null,
    facePhotoLeft:
      cleanLeft ?? store.users[idx].facePhotoLeft ?? null,
    facePhotoRight:
      cleanRight ?? store.users[idx].facePhotoRight ?? null,
    faceEncoding: encoding,
    faceDescriptor: parsedDescriptor ?? store.users[idx].faceDescriptor ?? null,
    faceDescriptors:
      parsedDescriptors ?? store.users[idx].faceDescriptors ?? null,
    faceAngles: 3,
  };
  return sanitizeUser(store.users[idx]);
}

// ---------- STUDENT SELF-REGISTRATION REQUESTS (APPROVAL WORKFLOW) ----------
function normalizeSchoolSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^(school|sch)[-_]?/i, "")
    .replace(/[^a-z0-9]/g, "");
}

async function resolveCanonicalSchoolId(rawSchoolId: string): Promise<string> {
  const trimmed = (rawSchoolId || "").trim();
  const slug = normalizeSchoolSlug(trimmed);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const dbSchools = await prisma.school.findMany({
        orderBy: { code: "asc" },
        include: {
          users: {
            where: { role: "ADMIN" },
            take: 1,
            select: { identifier: true },
          },
        },
      });

      const direct = dbSchools.find((s) => s.id === trimmed);
      if (direct) return direct.id;

      const byMeta = dbSchools.find((s) => {
        const adminId = s.users[0]?.identifier || "";
        return (
          s.code.toLowerCase() === trimmed.toLowerCase() ||
          s.shortName.toLowerCase() === trimmed.toLowerCase() ||
          s.name.toLowerCase() === trimmed.toLowerCase() ||
          adminId.toLowerCase() === trimmed.toLowerCase() ||
          (slug.length > 0 &&
            (normalizeSchoolSlug(s.id) === slug ||
              normalizeSchoolSlug(s.code) === slug ||
              normalizeSchoolSlug(s.shortName) === slug ||
              normalizeSchoolSlug(s.name) === slug ||
              normalizeSchoolSlug(adminId) === slug))
        );
      });
      if (byMeta) return byMeta.id;

      // Match against SEED_SCHOOLS (handles "school-sdn01gt", "sch-sdn01-gt", "sdn01gt", etc.)
      const seedMatch = SEED_SCHOOLS.find(
        (s) =>
          s.id === trimmed ||
          s.code.toLowerCase() === trimmed.toLowerCase() ||
          (s.adminUsername &&
            s.adminUsername.toLowerCase() === trimmed.toLowerCase()) ||
          (slug.length > 0 &&
            (normalizeSchoolSlug(s.id) === slug ||
              normalizeSchoolSlug(s.code) === slug ||
              (s.adminUsername && normalizeSchoolSlug(s.adminUsername) === slug)))
      );

      if (seedMatch) {
        const dbBySeed = dbSchools.find(
          (s) =>
            s.code.toLowerCase() === seedMatch.code.toLowerCase() ||
            s.name.toLowerCase() === seedMatch.name.toLowerCase() ||
            normalizeSchoolSlug(s.code) === normalizeSchoolSlug(seedMatch.code)
        );
        if (dbBySeed) return dbBySeed.id;

        // Auto-seed this school into Neon DB so StudentRegistrationRequest_schoolId_fkey NEVER fails!
        const createdSchool = await prisma.school.upsert({
          where: { code: seedMatch.code },
          update: {},
          create: {
            id: seedMatch.id,
            code: seedMatch.code,
            name: seedMatch.name,
            shortName: seedMatch.shortName,
            level: seedMatch.level,
            nagari: seedMatch.nagari,
            kecamatan: seedMatch.kecamatan,
            kabupaten: seedMatch.kabupaten,
            provinsi: seedMatch.provinsi,
            address: seedMatch.address,
            motto: seedMatch.motto,
            profileSummary: seedMatch.profileSummary || "",
            locationCoords: seedMatch.locationCoords || null,
            cutoffTime: seedMatch.cutoffTime,
            dismissalTime: seedMatch.dismissalTime,
          },
        });
        if (seedMatch.adminUsername) {
          await prisma.user
            .upsert({
              where: { identifier: seedMatch.adminUsername },
              update: {},
              create: {
                schoolId: createdSchool.id,
                role: "ADMIN",
                name: `Admin ${seedMatch.shortName}`,
                identifier: seedMatch.adminUsername,
                password: hashPassword("kknugm2027*"),
                gender: "LAKI_LAKI",
                className: "Kepala Sekolah & Tata Usaha",
                faceRegistered: false,
              },
            })
            .catch(() => {});
        }
        return createdSchool.id;
      }

      if (dbSchools.length > 0 && trimmed) {
        throw new Error(
          `Sekolah "${trimmed}" tidak ditemukan di database Neon.`
        );
      }
    } catch (e) {
      if (
        e instanceof Error &&
        e.message.includes("tidak ditemukan di database Neon")
      ) {
        throw e;
      }
      console.warn("Prisma resolveCanonicalSchoolId fallback:", e);
    }
  }

  const schools = getMemStore().schools;
  const memMatch = schools.find(
    (s) =>
      s.id === trimmed ||
      s.code.toLowerCase() === trimmed.toLowerCase() ||
      (s.adminUsername &&
        s.adminUsername.toLowerCase() === trimmed.toLowerCase()) ||
      (slug.length > 0 &&
        (normalizeSchoolSlug(s.id) === slug ||
          normalizeSchoolSlug(s.code) === slug ||
          (s.adminUsername && normalizeSchoolSlug(s.adminUsername) === slug)))
  );
  return memMatch?.id || trimmed;
}

export async function listStudentRegRequests(schoolId?: string) {
  const schools = await listSchools();
  const canonicalSchoolId = schoolId
    ? await resolveCanonicalSchoolId(schoolId).catch(() => schoolId)
    : undefined;
  const matchedSchool = canonicalSchoolId
    ? schools.find((s) => s.id === canonicalSchoolId)
    : undefined;

  const prisma = getPrisma();
  if (prisma) {
    try {
      const candidateIds = canonicalSchoolId
        ? Array.from(
            new Set(
              [
                canonicalSchoolId,
                schoolId,
                matchedSchool?.code,
                matchedSchool?.adminUsername,
              ].filter((v): v is string => Boolean(v && v.trim()))
            )
          )
        : undefined;

      const rows = await prisma.studentRegistrationRequest.findMany({
        where: candidateIds ? { schoolId: { in: candidateIds } } : undefined,
        orderBy: { createdAt: "desc" },
      });
      return rows.map((r) => ({
        id: r.id,
        schoolId: r.schoolId,
        schoolName:
          schools.find((s) => s.id === r.schoolId)?.shortName ||
          schools.find((s) => s.code === r.schoolId)?.shortName ||
          r.schoolId,
        fullName: r.fullName,
        nisn: r.nisn,
        className: r.className,
        gender: r.gender,
        status: r.status,
        reviewedBy: r.reviewedBy,
        reviewedAt: r.reviewedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }));
    } catch (e) {
      console.warn("Prisma listStudentRegRequests fallback:", e);
    }
  }

  return getMemStore()
    .studentRegRequests.filter(
      (r) =>
        !canonicalSchoolId ||
        r.schoolId === canonicalSchoolId ||
        r.schoolId === schoolId
    )
    .map(({ passwordHash: _ph, ...safe }) => ({
      ...safe,
      schoolName:
        schools.find((s) => s.id === safe.schoolId)?.shortName ||
        safe.schoolName,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createStudentRegRequest(input: {
  schoolId: string;
  fullName: string;
  nisn: string;
  className: string;
  gender: Gender;
  password: string;
}) {
  const fullName = sanitizeInput(input.fullName, 120);
  const nisn = sanitizeInput(input.nisn, 60);
  const className = sanitizeInput(input.className, 60);
  const gender: Gender = input.gender === "PEREMPUAN" ? "PEREMPUAN" : "LAKI_LAKI";
  const passwordHash = hashPassword(input.password || "edukoto123");
  const canonicalSchoolId = await resolveCanonicalSchoolId(input.schoolId);

  const prisma = getPrisma();
  if (prisma) {
    const existingGlobal = await prisma.user.findFirst({
      where: { identifier: { equals: nisn, mode: "insensitive" } },
      select: { id: true },
    });
    if (existingGlobal) {
      throw new Error(
        `NISN/Username "${nisn}" sudah terdaftar aktif di sistem EduKoto.`
      );
    }

    const existingPending = await prisma.studentRegistrationRequest.findFirst({
      where: {
        nisn: { equals: nisn, mode: "insensitive" },
        status: "PENDING",
      },
      select: { id: true },
    });
    if (existingPending) {
      throw new Error(
        `Pengajuan akun untuk NISN "${nisn}" sudah tercatat dan sedang menunggu persetujuan Admin.`
      );
    }

    const created = await prisma.studentRegistrationRequest.create({
      data: {
        schoolId: canonicalSchoolId,
        fullName,
        nisn,
        className,
        gender,
        passwordHash,
        status: "PENDING",
      },
    });
    const school = await getSchoolById(canonicalSchoolId);
    return {
      id: created.id,
      schoolId: created.schoolId,
      schoolName: school?.shortName,
      fullName: created.fullName,
      nisn: created.nisn,
      className: created.className,
      gender: created.gender,
      status: created.status,
      createdAt: created.createdAt.toISOString(),
    };
  }

  const existingUsers = await listUsers(canonicalSchoolId);
  if (
    existingUsers.some(
      (u) => u.identifier.toLowerCase() === nisn.toLowerCase()
    )
  ) {
    throw new Error(
      `NISN/Username "${nisn}" sudah terdaftar aktif di sekolah ini.`
    );
  }

  const school = await getSchoolById(canonicalSchoolId);
  const item: StoredStudentRegRequest = {
    id: generateId("sreg"),
    schoolId: canonicalSchoolId,
    schoolName: school?.shortName,
    fullName,
    nisn,
    className,
    gender,
    passwordHash,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  };
  getMemStore().studentRegRequests.unshift(item);
  const { passwordHash: _ph, ...safe } = item;
  return safe;
}

export async function reviewStudentRegRequest(
  id: string,
  decision: "APPROVED" | "REJECTED",
  reviewerName: string
) {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.studentRegistrationRequest.findUnique({
        where: { id },
      });
      if (!existing) return null;

      if (decision === "APPROVED") {
        await prisma.user.upsert({
          where: { identifier: existing.nisn },
          update: {
            name: existing.fullName,
            className: existing.className,
            gender: existing.gender,
            password: existing.passwordHash,
            schoolId: existing.schoolId,
            role: "STUDENT",
          },
          create: {
            schoolId: existing.schoolId,
            role: "STUDENT",
            name: existing.fullName,
            identifier: existing.nisn,
            password: existing.passwordHash,
            gender: existing.gender,
            className: existing.className,
            faceRegistered: false,
            faceAngles: 0,
          },
        });
      }

      const updated = await prisma.studentRegistrationRequest.update({
        where: { id },
        data: {
          status: decision as ResetRequestStatus,
          reviewedBy: reviewerName,
          reviewedAt: new Date(),
        },
      });
      return {
        id: updated.id,
        schoolId: updated.schoolId,
        fullName: updated.fullName,
        nisn: updated.nisn,
        className: updated.className,
        gender: updated.gender,
        status: updated.status,
        reviewedBy: updated.reviewedBy,
        reviewedAt: updated.reviewedAt?.toISOString() ?? null,
        createdAt: updated.createdAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma reviewStudentRegRequest fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.studentRegRequests.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const reqItem = store.studentRegRequests[idx];

  if (decision === "APPROVED") {
    const existingIdx = store.users.findIndex(
      (u) => u.identifier.toLowerCase() === reqItem.nisn.toLowerCase()
    );
    const activeStudent: User = {
      id: existingIdx >= 0 ? store.users[existingIdx].id : generateId("usr"),
      schoolId: reqItem.schoolId,
      role: "STUDENT",
      name: reqItem.fullName,
      identifier: reqItem.nisn,
      password: reqItem.passwordHash || hashPassword("edukoto123"),
      gender: reqItem.gender,
      className: reqItem.className,
      faceRegistered: false,
      faceAngles: 0,
    };
    if (existingIdx >= 0) store.users[existingIdx] = activeStudent;
    else store.users.push(activeStudent);
  }

  store.studentRegRequests[idx] = {
    ...reqItem,
    status: decision,
    reviewedBy: reviewerName,
    reviewedAt: new Date().toISOString(),
  };
  const { passwordHash: _ph, ...safe } = store.studentRegRequests[idx];
  return safe;
}

// ---------- RESET REQUESTS (APPROVAL WORKFLOW) ----------
export async function listResetRequests(
  schoolId?: string
): Promise<ResetRequest[]> {
  const schools = await listSchools();
  const canonicalSchoolId = schoolId
    ? await resolveCanonicalSchoolId(schoolId).catch(() => schoolId)
    : undefined;
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.resetRequest.findMany({
        where: canonicalSchoolId ? { schoolId: canonicalSchoolId } : undefined,
        orderBy: { createdAt: "desc" },
      });
      return rows.map((r) => ({
        id: r.id,
        schoolId: r.schoolId,
        schoolName: schools.find((s) => s.id === r.schoolId)?.shortName,
        userId: r.userId,
        currentIdentifier: r.currentIdentifier,
        fullName: r.fullName,
        requestedUsername: r.requestedUsername,
        hasPasswordChange: Boolean(r.requestedPasswordHash),
        reason: r.reason,
        status: r.status,
        reviewedBy: r.reviewedBy,
        reviewedAt: r.reviewedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }));
    } catch (e) {
      console.warn("Prisma listResetRequests fallback:", e);
    }
  }

  return getMemStore()
    .resetRequests.filter(
      (r) => !canonicalSchoolId || r.schoolId === canonicalSchoolId
    )
    .map((r) => ({
      ...r,
      schoolName:
        schools.find((s) => s.id === r.schoolId)?.shortName || r.schoolName,
      requestedPasswordHash: undefined, // never expose hash to client
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createResetRequest(input: {
  schoolId: string;
  currentIdentifier: string;
  fullName: string;
  requestedUsername?: string;
  requestedPassword?: string;
  reason?: string;
}): Promise<ResetRequest> {
  const currentIdentifier = sanitizeInput(input.currentIdentifier, 60);
  const fullName = sanitizeInput(input.fullName, 120);
  const requestedUsername = input.requestedUsername
    ? sanitizeInput(input.requestedUsername, 60)
    : null;
  const requestedPasswordHash = input.requestedPassword
    ? hashPassword(input.requestedPassword)
    : null;
  const reason = input.reason ? sanitizeInput(input.reason, 300) : null;
  const canonicalSchoolId = await resolveCanonicalSchoolId(input.schoolId);

  const users = await listUsers(canonicalSchoolId);
  const matched = users.find(
    (u) =>
      u.identifier.toLowerCase() === currentIdentifier.toLowerCase() ||
      u.name.toLowerCase() === fullName.toLowerCase()
  );

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.resetRequest.create({
        data: {
          schoolId: canonicalSchoolId,
          userId: matched?.id ?? null,
          currentIdentifier,
          fullName,
          requestedUsername,
          requestedPasswordHash,
          reason,
          status: "PENDING",
        },
      });
      return {
        id: created.id,
        schoolId: created.schoolId,
        userId: created.userId,
        currentIdentifier: created.currentIdentifier,
        fullName: created.fullName,
        requestedUsername: created.requestedUsername,
        hasPasswordChange: Boolean(created.requestedPasswordHash),
        reason: created.reason,
        status: created.status,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma createResetRequest fallback:", e);
    }
  }

  const school = await getSchoolById(canonicalSchoolId);
  const item: ResetRequest = {
    id: generateId("rst"),
    schoolId: canonicalSchoolId,
    schoolName: school?.shortName,
    userId: matched?.id ?? null,
    currentIdentifier,
    fullName,
    requestedUsername,
    hasPasswordChange: Boolean(requestedPasswordHash),
    requestedPasswordHash,
    reason,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  };
  getMemStore().resetRequests.unshift(item);
  return { ...item, requestedPasswordHash: undefined };
}

export async function reviewResetRequest(
  id: string,
  decision: "APPROVED" | "REJECTED",
  reviewerName: string
): Promise<ResetRequest | null> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.resetRequest.findUnique({ where: { id } });
      if (!existing) return null;

      if (decision === "APPROVED") {
        // Apply credential changes ONLY after Admin approves!
        const targetUser = existing.userId
          ? await prisma.user.findUnique({ where: { id: existing.userId } })
          : await prisma.user.findFirst({
              where: {
                schoolId: existing.schoolId,
                identifier: {
                  equals: existing.currentIdentifier,
                  mode: "insensitive",
                },
              },
            });

        if (targetUser) {
          await prisma.user.update({
            where: { id: targetUser.id },
            data: {
              ...(existing.requestedUsername
                ? { identifier: existing.requestedUsername }
                : {}),
              ...(existing.requestedPasswordHash
                ? { password: existing.requestedPasswordHash }
                : {}),
            },
          });
        }
      }

      const updated = await prisma.resetRequest.update({
        where: { id },
        data: {
          status: decision as ResetRequestStatus,
          reviewedBy: reviewerName,
          reviewedAt: new Date(),
        },
      });
      return {
        id: updated.id,
        schoolId: updated.schoolId,
        userId: updated.userId,
        currentIdentifier: updated.currentIdentifier,
        fullName: updated.fullName,
        requestedUsername: updated.requestedUsername,
        hasPasswordChange: Boolean(updated.requestedPasswordHash),
        reason: updated.reason,
        status: updated.status,
        reviewedBy: updated.reviewedBy,
        reviewedAt: updated.reviewedAt?.toISOString() ?? null,
        createdAt: updated.createdAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma reviewResetRequest fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.resetRequests.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const reqItem = store.resetRequests[idx];

  if (decision === "APPROVED") {
    const uIdx = store.users.findIndex(
      (u) =>
        (reqItem.userId && u.id === reqItem.userId) ||
        (u.schoolId === reqItem.schoolId &&
          u.identifier.toLowerCase() === reqItem.currentIdentifier.toLowerCase())
    );
    if (uIdx >= 0) {
      if (reqItem.requestedUsername) {
        store.users[uIdx].identifier = reqItem.requestedUsername;
      }
      if (reqItem.requestedPasswordHash) {
        store.users[uIdx].password = reqItem.requestedPasswordHash;
      }
    }
  }

  store.resetRequests[idx] = {
    ...reqItem,
    status: decision,
    reviewedBy: reviewerName,
    reviewedAt: new Date().toISOString(),
  };
  return { ...store.resetRequests[idx], requestedPasswordHash: undefined };
}

// ---------- ATTENDANCE (PRECISION TO SECONDS + 4 SCENARIOS + CRUD) ----------
export async function listAttendance(
  schoolId: string,
  date?: string
): Promise<AttendanceRecord[]> {
  const targetDate = date || getTodayWibDate();
  const prisma = getPrisma();
  if (prisma) {
    try {
      const schoolExists = await prisma.school.findUnique({
        where: { id: schoolId },
        select: { id: true },
      });
      if (schoolExists) {
        const rows = await prisma.attendance.findMany({
          where: { schoolId, date: targetDate },
          include: { student: true },
          orderBy: { updatedAt: "desc" },
        });
        return rows.map((r) => ({
          id: r.id,
          schoolId: r.schoolId,
          studentId: r.studentId,
          studentName: r.student.name,
          studentIdentifier: r.student.identifier,
          studentGender: r.student.gender,
          className: r.student.className,
          date: r.date,
          checkInTime: r.checkInTime,
          checkInStatus: r.checkInStatus,
          lateSeconds: r.lateSeconds,
          checkOutTime: r.checkOutTime,
          checkOutStatus: r.checkOutStatus,
          gateLabel: r.gateLabel,
          confidence: r.confidence,
          livenessPassed: r.livenessPassed,
          updatedAt: r.updatedAt.toISOString(),
        }));
      }
    } catch (e) {
      console.warn("Prisma listAttendance fallback:", e);
    }
  }

  return getMemStore()
    .attendances.filter((a) => a.schoolId === schoolId && a.date === targetDate)
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

/**
 * Handles all 4 Face Attendance AI Scenarios with precision to the second + Anti-Proxy check + Gender TTS text.
 */
export async function scanAttendance(params: {
  schoolId: string;
  studentId?: string | null; // claimed student ID (optional in auto-scan)
  detectedFaceOwnerId?: string | null; // explicit matched face owner ID
  probeDescriptor?: number[] | null; // real 128-dim descriptor extracted from live camera
  mode: "MASUK" | "PULANG";
  gateLabel?: string;
  timeOverride?: string; // HH:MM or HH:MM:SS
  statusOverride?: CheckInStatus;
  confidence?: number;
  isManual?: boolean;
}): Promise<FaceScanResult> {
  const school = await getSchoolById(params.schoolId);
  if (!school) {
    throw new Error("Sekolah tidak ditemukan");
  }

  const schoolUsers = await listUsers(params.schoolId);
  const probeVec = parseFaceDescriptor(params.probeDescriptor);

  // If a real biometric descriptor is supplied from camera, match against all 3 stored angle vectors (threshold < 0.56)
  let resolvedOwnerId: string | null | undefined = params.detectedFaceOwnerId;
  if (!params.isManual && probeVec && resolvedOwnerId === undefined) {
    const matchedByVec = await findUserByBiometricMatch(
      [probeVec],
      null,
      undefined,
      params.schoolId,
      FACE_ATTENDANCE_THRESHOLD
    );
    resolvedOwnerId = matchedByVec ? matchedByVec.id : null;
  }

  // SCENARIO 1: Auto-scan detects an unregistered face
  if (!params.isManual && !params.studentId && !resolvedOwnerId) {
    return {
      outcome: "UNREGISTERED",
      attendance: null,
      matchedStudent: null,
      speechText:
        "Wajah belum terdaftar, silakan daftarkan verifikasi wajah terlebih dahulu.",
    };
  }

  // SCENARIO 4: Anti-Proxy / Wrong Person check when student selected a name/NISN
  if (
    !params.isManual &&
    params.studentId &&
    resolvedOwnerId !== undefined &&
    resolvedOwnerId !== params.studentId
  ) {
    const actualOwner = resolvedOwnerId
      ? schoolUsers.find((u) => u.id === resolvedOwnerId)
      : null;

    if (actualOwner) {
      return {
        outcome: "WRONG_PERSON_KNOWN",
        attendance: null,
        matchedStudent: {
          id: actualOwner.id,
          name: actualOwner.name,
          gender: actualOwner.gender,
          className: actualOwner.className,
        },
        speechText: `Salah orang, tolong periksa identitas dengan benar. Ini adalah anak bernama ${actualOwner.name}.`,
        speechGender: actualOwner.gender,
      };
    }

    return {
      outcome: "WRONG_PERSON_UNKNOWN",
      attendance: null,
      matchedStudent: null,
      speechText: "Salah orang, tolong periksa identitas dengan benar.",
    };
  }

  const targetStudentId = resolvedOwnerId || params.studentId;
  const student = schoolUsers.find((u) => u.id === targetStudentId);

  if (!student) {
    return {
      outcome: "UNREGISTERED",
      attendance: null,
      matchedStudent: null,
      speechText:
        "Wajah belum terdaftar, silakan daftarkan verifikasi wajah terlebih dahulu.",
    };
  }

  if (!params.isManual && !student.faceRegistered) {
    return {
      outcome: "UNREGISTERED",
      attendance: null,
      matchedStudent: null,
      speechText:
        "Wajah belum terdaftar, silakan daftarkan verifikasi wajah terlebih dahulu.",
    };
  }

  const date = getTodayWibDate();
  const rawTime = params.timeOverride || getCurrentWibTimeSeconds();
  const punctuality = evaluatePunctuality(rawTime, school.cutoffTime);
  const computedInStatus: CheckInStatus =
    params.statusOverride || punctuality.status;
  const lateSeconds =
    params.statusOverride === "TEPAT_WAKTU"
      ? 0
      : punctuality.lateSeconds;
  const scanTimeFormatted = punctuality.formattedTime;
  const checkOutStatus = computeCheckOutStatus(
    scanTimeFormatted,
    school.dismissalTime
  );
  const gateLabel = sanitizeInput(
    params.gateLabel ||
      (params.mode === "MASUK"
        ? "Gerbang Pagi Sekolah"
        : `Pintu Kelas / Gerbang Pulang (${student.className || "Umum"})`),
    120
  );
  const confidence = params.confidence ?? 99.1;

  let record: AttendanceRecord | null = null;
  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.attendance.findUnique({
        where: { studentId_date: { studentId: student.id, date } },
      });

      const saved = existing
        ? await prisma.attendance.update({
            where: { id: existing.id },
            data:
              params.mode === "MASUK"
                ? {
                    checkInTime: scanTimeFormatted,
                    checkInStatus: computedInStatus,
                    lateSeconds,
                    gateLabel,
                    confidence,
                    livenessPassed: true,
                  }
                : {
                    checkOutTime: scanTimeFormatted,
                    checkOutStatus,
                    gateLabel,
                    confidence,
                    livenessPassed: true,
                  },
          })
        : await prisma.attendance.create({
            data: {
              schoolId: school.id,
              studentId: student.id,
              date,
              checkInTime: params.mode === "MASUK" ? scanTimeFormatted : null,
              checkInStatus: params.mode === "MASUK" ? computedInStatus : null,
              lateSeconds: params.mode === "MASUK" ? lateSeconds : 0,
              checkOutTime: params.mode === "PULANG" ? scanTimeFormatted : null,
              checkOutStatus:
                params.mode === "PULANG" ? checkOutStatus : "BELUM_PULANG",
              gateLabel,
              confidence,
              livenessPassed: true,
            },
          });

      record = {
        id: saved.id,
        schoolId: saved.schoolId,
        studentId: saved.studentId,
        studentName: student.name,
        studentIdentifier: student.identifier,
        studentGender: student.gender,
        className: student.className,
        date: saved.date,
        checkInTime: saved.checkInTime,
        checkInStatus: saved.checkInStatus,
        lateSeconds: saved.lateSeconds,
        checkOutTime: saved.checkOutTime,
        checkOutStatus: saved.checkOutStatus,
        gateLabel: saved.gateLabel,
        confidence: saved.confidence,
        livenessPassed: saved.livenessPassed,
        updatedAt: saved.updatedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma scanAttendance fallback:", e);
    }
  }

  if (!record) {
    const store = getMemStore();
    const idx = store.attendances.findIndex(
      (a) => a.studentId === student.id && a.date === date
    );
    const nowIso = new Date().toISOString();

    if (idx >= 0) {
      const existing = store.attendances[idx];
      store.attendances[idx] =
        params.mode === "MASUK"
          ? {
              ...existing,
              checkInTime: scanTimeFormatted,
              checkInStatus: computedInStatus,
              lateSeconds,
              gateLabel,
              confidence,
              livenessPassed: true,
              updatedAt: nowIso,
            }
          : {
              ...existing,
              checkOutTime: scanTimeFormatted,
              checkOutStatus,
              gateLabel,
              confidence,
              livenessPassed: true,
              updatedAt: nowIso,
            };
      record = store.attendances[idx];
    } else {
      record = {
        id: generateId("att"),
        schoolId: school.id,
        studentId: student.id,
        studentName: student.name,
        studentIdentifier: student.identifier,
        studentGender: student.gender,
        className: student.className,
        date,
        checkInTime: params.mode === "MASUK" ? scanTimeFormatted : null,
        checkInStatus: params.mode === "MASUK" ? computedInStatus : null,
        lateSeconds: params.mode === "MASUK" ? lateSeconds : 0,
        checkOutTime: params.mode === "PULANG" ? scanTimeFormatted : null,
        checkOutStatus:
          params.mode === "PULANG" ? checkOutStatus : "BELUM_PULANG",
        gateLabel,
        confidence,
        livenessPassed: true,
        updatedAt: nowIso,
      };
      store.attendances.unshift(record);
    }
  }

  if (params.mode === "PULANG") {
    return {
      outcome: "CHECKOUT",
      attendance: record,
      matchedStudent: {
        id: student.id,
        name: student.name,
        gender: student.gender,
        className: student.className,
      },
      speechText: `Terima kasih, ${student.name}. Absen pulang tercatat, hati-hati di jalan.`,
      speechGender: student.gender,
    };
  }

  // SCENARIO 3: Late by >= 1 second
  if (computedInStatus === "TERLAMBAT") {
    return {
      outcome: "LATE",
      attendance: record,
      matchedStudent: {
        id: student.id,
        name: student.name,
        gender: student.gender,
        className: student.className,
      },
      speechText: "Tolong, besok jangan terlambat lagi nak.",
      speechGender: student.gender,
      lateSeconds,
    };
  }

  // SCENARIO 2: Verified & On-Time
  return {
    outcome: "ON_TIME",
    attendance: record,
    matchedStudent: {
      id: student.id,
      name: student.name,
      gender: student.gender,
      className: student.className,
    },
    speechText: `Selamat datang, ${student.name}.`,
    speechGender: student.gender,
    lateSeconds: 0,
  };
}

export async function updateAttendanceRecord(
  id: string,
  patch: Partial<
    Pick<
      AttendanceRecord,
      "checkInTime" | "checkInStatus" | "checkOutTime" | "checkOutStatus" | "gateLabel"
    >
  >
): Promise<AttendanceRecord | null> {
  const clean = {
    ...(patch.checkInTime !== undefined
      ? {
          checkInTime: patch.checkInTime
            ? normalizeTimeToSeconds(patch.checkInTime).formatted
            : null,
        }
      : {}),
    ...(patch.checkInStatus !== undefined
      ? { checkInStatus: patch.checkInStatus }
      : {}),
    ...(patch.checkOutTime !== undefined
      ? {
          checkOutTime: patch.checkOutTime
            ? normalizeTimeToSeconds(patch.checkOutTime).formatted
            : null,
        }
      : {}),
    ...(patch.checkOutStatus !== undefined
      ? { checkOutStatus: patch.checkOutStatus }
      : {}),
    ...(patch.gateLabel !== undefined
      ? { gateLabel: sanitizeInput(patch.gateLabel, 120) }
      : {}),
  };

  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.attendance.update({
        where: { id },
        data: clean,
        include: { student: true },
      });
      return {
        id: updated.id,
        schoolId: updated.schoolId,
        studentId: updated.studentId,
        studentName: updated.student.name,
        studentIdentifier: updated.student.identifier,
        studentGender: updated.student.gender,
        className: updated.student.className,
        date: updated.date,
        checkInTime: updated.checkInTime,
        checkInStatus: updated.checkInStatus,
        lateSeconds: updated.lateSeconds,
        checkOutTime: updated.checkOutTime,
        checkOutStatus: updated.checkOutStatus,
        gateLabel: updated.gateLabel,
        confidence: updated.confidence,
        livenessPassed: updated.livenessPassed,
        updatedAt: updated.updatedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma updateAttendance fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.attendances.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  store.attendances[idx] = {
    ...store.attendances[idx],
    ...clean,
    updatedAt: new Date().toISOString(),
  };
  return store.attendances[idx];
}

export async function deleteAttendanceRecord(id: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.attendance.delete({ where: { id } });
      return true;
    } catch (e) {
      console.warn("Prisma deleteAttendance fallback:", e);
    }
  }
  const store = getMemStore();
  const before = store.attendances.length;
  store.attendances = store.attendances.filter((a) => a.id !== id);
  return store.attendances.length < before;
}

// ---------- SYSTEM RELEASES (OTA AUTO-UPDATE) ----------
export async function getLatestSystemRelease(): Promise<SystemRelease> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const row = await prisma.systemRelease.findFirst({
        orderBy: { publishedAt: "desc" },
      });
      if (row) {
        return {
          id: row.id,
          version: row.version,
          channel: row.channel,
          releaseNotes: row.releaseNotes,
          forceUpdate: row.forceUpdate,
          publishedBy: row.publishedBy,
          publishedAt: row.publishedAt.toISOString(),
        };
      }
    } catch (e) {
      console.warn("Prisma getLatestSystemRelease fallback:", e);
    }
  }
  const releases = getMemStore().releases;
  return releases[0] || buildSeedSystemRelease();
}

export async function publishSystemRelease(input: {
  version: string;
  releaseNotes: string;
  forceUpdate?: boolean;
  publishedBy?: string;
}): Promise<SystemRelease> {
  const version = sanitizeInput(input.version, 30);
  const releaseNotes = sanitizeInput(input.releaseNotes, 600);
  const publishedBy = sanitizeInput(
    input.publishedBy || "Dafa Novran Hasjrullah",
    100
  );

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.systemRelease.upsert({
        where: { version },
        update: {
          releaseNotes,
          forceUpdate: Boolean(input.forceUpdate),
          publishedBy,
          publishedAt: new Date(),
        },
        create: {
          version,
          releaseNotes,
          forceUpdate: Boolean(input.forceUpdate),
          publishedBy,
        },
      });
      return {
        id: created.id,
        version: created.version,
        channel: created.channel,
        releaseNotes: created.releaseNotes,
        forceUpdate: created.forceUpdate,
        publishedBy: created.publishedBy,
        publishedAt: created.publishedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma publishSystemRelease fallback:", e);
    }
  }

  const release: SystemRelease = {
    id: generateId("rel"),
    version,
    channel: "production",
    releaseNotes,
    forceUpdate: Boolean(input.forceUpdate),
    publishedBy,
    publishedAt: new Date().toISOString(),
  };
  getMemStore().releases.unshift(release);
  return release;
}

// ---------- E-LEARNING ----------
export async function listCourses(schoolId: string): Promise<Course[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.course.findMany({
        where: { schoolId },
        include: {
          teacher: true,
          materials: { orderBy: { createdAt: "desc" } },
          assignments: {
            orderBy: { createdAt: "desc" },
            include: {
              submissions: {
                include: { student: true },
                orderBy: { submittedAt: "desc" },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
      if (rows.length > 0) {
        return rows.map((c) => ({
          id: c.id,
          schoolId: c.schoolId,
          teacherId: c.teacherId,
          teacherName: c.teacher.name,
          title: c.title,
          subject: c.subject,
          className: c.className,
          description: c.description,
          createdAt: c.createdAt.toISOString(),
          materials: c.materials.map((m) => ({
            id: m.id,
            courseId: m.courseId,
            title: m.title,
            content: m.content,
            videoUrl: m.videoUrl,
            docUrl: m.docUrl,
            createdAt: m.createdAt.toISOString(),
          })),
          assignments: c.assignments.map((a) => ({
            id: a.id,
            courseId: a.courseId,
            title: a.title,
            description: a.description,
            dueDate: a.dueDate,
            maxScore: a.maxScore,
            createdAt: a.createdAt.toISOString(),
            submissions: a.submissions.map((s) => ({
              id: s.id,
              assignmentId: s.assignmentId,
              studentId: s.studentId,
              studentName: s.student.name,
              studentClassName: s.student.className,
              answerText: s.answerText,
              attachmentUrl: s.attachmentUrl,
              photoUrl: s.photoUrl,
              score: s.score,
              feedback: s.feedback,
              submittedAt: s.submittedAt.toISOString(),
              gradedAt: s.gradedAt?.toISOString() ?? null,
            })),
          })),
        }));
      }
    } catch (e) {
      console.warn("Prisma listCourses fallback:", e);
    }
  }

  return getMemStore().courses.filter((c) => c.schoolId === schoolId);
}

export async function createCourse(input: {
  schoolId: string;
  teacherId: string;
  teacherName?: string;
  title: string;
  subject: string;
  className: string;
  description: string;
}): Promise<Course> {
  const title = sanitizeInput(input.title, 160);
  const subject = sanitizeInput(input.subject, 80);
  const className = sanitizeInput(input.className, 60);
  const description = sanitizeInput(input.description, 800);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.course.create({
        data: {
          schoolId: input.schoolId,
          teacherId: input.teacherId,
          title,
          subject,
          className,
          description,
        },
        include: { teacher: true },
      });
      return {
        id: created.id,
        schoolId: created.schoolId,
        teacherId: created.teacherId,
        teacherName: created.teacher.name,
        title: created.title,
        subject: created.subject,
        className: created.className,
        description: created.description,
        createdAt: created.createdAt.toISOString(),
        materials: [],
        assignments: [],
      };
    } catch (e) {
      console.warn("Prisma createCourse fallback:", e);
    }
  }

  const course: Course = {
    id: generateId("crs"),
    schoolId: input.schoolId,
    teacherId: input.teacherId,
    teacherName: input.teacherName || "Guru Mapel",
    title,
    subject,
    className,
    description,
    createdAt: new Date().toISOString(),
    materials: [],
    assignments: [],
  };
  getMemStore().courses.unshift(course);
  return course;
}

export async function addMaterial(input: {
  courseId: string;
  title: string;
  content: string;
  videoUrl?: string;
  docUrl?: string;
}) {
  const title = sanitizeInput(input.title, 160);
  const content = sanitizeInput(input.content, 4000);
  const videoUrl = sanitizeMediaUrl(input.videoUrl);
  const docUrl = sanitizeMediaUrl(input.docUrl);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.material.create({
        data: { courseId: input.courseId, title, content, videoUrl, docUrl },
      });
      return {
        id: created.id,
        courseId: created.courseId,
        title: created.title,
        content: created.content,
        videoUrl: created.videoUrl,
        docUrl: created.docUrl,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma addMaterial fallback:", e);
    }
  }

  const store = getMemStore();
  const course = store.courses.find((c) => c.id === input.courseId);
  if (!course) return null;
  const mat = {
    id: generateId("mat"),
    courseId: input.courseId,
    title,
    content,
    videoUrl,
    docUrl,
    createdAt: new Date().toISOString(),
  };
  course.materials.unshift(mat);
  return mat;
}

export async function addAssignment(input: {
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore?: number;
}) {
  const title = sanitizeInput(input.title, 160);
  const description = sanitizeInput(input.description, 2000);
  const dueDate = sanitizeInput(input.dueDate, 20);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.assignment.create({
        data: {
          courseId: input.courseId,
          title,
          description,
          dueDate,
          maxScore: input.maxScore ?? 100,
        },
      });
      return {
        id: created.id,
        courseId: created.courseId,
        title: created.title,
        description: created.description,
        dueDate: created.dueDate,
        maxScore: created.maxScore,
        createdAt: created.createdAt.toISOString(),
        submissions: [],
      };
    } catch (e) {
      console.warn("Prisma addAssignment fallback:", e);
    }
  }

  const store = getMemStore();
  const course = store.courses.find((c) => c.id === input.courseId);
  if (!course) return null;
  const asg = {
    id: generateId("asg"),
    courseId: input.courseId,
    title,
    description,
    dueDate,
    maxScore: input.maxScore ?? 100,
    createdAt: new Date().toISOString(),
    submissions: [],
  };
  course.assignments.unshift(asg);
  return asg;
}

export async function submitAssignment(input: {
  assignmentId: string;
  studentId: string;
  studentName?: string;
  studentClassName?: string | null;
  answerText: string;
  attachmentUrl?: string;
  photoUrl?: string;
}): Promise<Submission | null> {
  const answerText = sanitizeInput(input.answerText, 4000);
  const photoUrl = sanitizeMediaUrl(input.photoUrl);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.submission.create({
        data: {
          assignmentId: input.assignmentId,
          studentId: input.studentId,
          answerText,
          attachmentUrl: input.attachmentUrl
            ? sanitizeInput(input.attachmentUrl, 240)
            : null,
          photoUrl,
        },
        include: { student: true },
      });
      return {
        id: created.id,
        assignmentId: created.assignmentId,
        studentId: created.studentId,
        studentName: created.student.name,
        studentClassName: created.student.className,
        answerText: created.answerText,
        attachmentUrl: created.attachmentUrl,
        photoUrl: created.photoUrl,
        score: created.score,
        feedback: created.feedback,
        submittedAt: created.submittedAt.toISOString(),
        gradedAt: created.gradedAt?.toISOString() ?? null,
      };
    } catch (e) {
      console.warn("Prisma submitAssignment fallback:", e);
    }
  }

  const store = getMemStore();
  for (const course of store.courses) {
    const asg = course.assignments.find((a) => a.id === input.assignmentId);
    if (asg) {
      const sub: Submission = {
        id: generateId("sub"),
        assignmentId: input.assignmentId,
        studentId: input.studentId,
        studentName: input.studentName || "Siswa",
        studentClassName: input.studentClassName || null,
        answerText,
        attachmentUrl: input.attachmentUrl || null,
        photoUrl,
        score: null,
        feedback: null,
        submittedAt: new Date().toISOString(),
        gradedAt: null,
      };
      asg.submissions.unshift(sub);
      return sub;
    }
  }
  return null;
}

export async function gradeSubmission(
  submissionId: string,
  score: number,
  feedback: string
): Promise<Submission | null> {
  const safeFeedback = sanitizeInput(feedback, 1000);
  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.submission.update({
        where: { id: submissionId },
        data: { score, feedback: safeFeedback, gradedAt: new Date() },
        include: { student: true },
      });
      return {
        id: updated.id,
        assignmentId: updated.assignmentId,
        studentId: updated.studentId,
        studentName: updated.student.name,
        studentClassName: updated.student.className,
        answerText: updated.answerText,
        attachmentUrl: updated.attachmentUrl,
        photoUrl: updated.photoUrl,
        score: updated.score,
        feedback: updated.feedback,
        submittedAt: updated.submittedAt.toISOString(),
        gradedAt: updated.gradedAt?.toISOString() ?? null,
      };
    } catch (e) {
      console.warn("Prisma gradeSubmission fallback:", e);
    }
  }

  const store = getMemStore();
  for (const course of store.courses) {
    for (const asg of course.assignments) {
      const idx = asg.submissions.findIndex((s) => s.id === submissionId);
      if (idx >= 0) {
        asg.submissions[idx] = {
          ...asg.submissions[idx],
          score,
          feedback: safeFeedback,
          gradedAt: new Date().toISOString(),
        };
        return asg.submissions[idx];
      }
    }
  }
  return null;
}

// ---------- DAILY LOGS ----------
export async function listDailyLogs(
  schoolId: string,
  date?: string,
  studentId?: string
): Promise<DailyLogEntry[]> {
  const targetDate = date || getTodayWibDate();
  const [users, attendances, courses] = await Promise.all([
    listUsers(schoolId, "STUDENT"),
    listAttendance(schoolId, targetDate),
    listCourses(schoolId),
  ]);

  let rawLogs: DailyLogEntry[] = [];
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.dailyLog.findMany({
        where: {
          schoolId,
          date: targetDate,
          ...(studentId ? { studentId } : {}),
        },
        include: { student: true },
      });
      rawLogs = rows.map((r) => ({
        id: r.id,
        schoolId: r.schoolId,
        studentId: r.studentId,
        studentName: r.student.name,
        className: r.student.className,
        date: r.date,
        attitude: r.attitude,
        teacherNote: r.teacherNote,
        authorName: r.authorName,
        updatedAt: r.updatedAt.toISOString(),
      }));
    } catch (e) {
      console.warn("Prisma listDailyLogs fallback:", e);
    }
  }

  if (rawLogs.length === 0) {
    rawLogs = getMemStore().dailyLogs.filter(
      (l) =>
        l.schoolId === schoolId &&
        l.date === targetDate &&
        (!studentId || l.studentId === studentId)
    );
  }

  const targetStudents = studentId
    ? users.filter((u) => u.id === studentId)
    : users;

  return targetStudents.map((stu) => {
    const log = rawLogs.find((l) => l.studentId === stu.id);
    const att = attendances.find((a) => a.studentId === stu.id) ?? null;

    const learningActivities: {
      id: string;
      title: string;
      detail: string;
      time: string;
      score?: number | null;
    }[] = [];

    courses.forEach((course) => {
      if (course.materials.length > 0) {
        learningActivities.push({
          id: `act-mat-${course.id}-${stu.id}`,
          title: `Mengikuti Kelas ${course.subject}`,
          detail: course.materials[0].title,
          time: "08:30",
        });
      }
      course.assignments.forEach((asg) => {
        const sub = asg.submissions.find((s) => s.studentId === stu.id);
        if (sub) {
          learningActivities.push({
            id: `act-sub-${sub.id}`,
            title: `Mengumpulkan Tugas: ${asg.title}`,
            detail:
              sub.score !== null && sub.score !== undefined
                ? `Dinilai ${sub.score}/${asg.maxScore}`
                : "Menunggu koreksi guru",
            time: new Date(sub.submittedAt).toISOString().slice(11, 16),
            score: sub.score,
          });
        }
      });
    });

    return {
      id: log?.id || `log-${stu.id}-${targetDate}`,
      schoolId,
      studentId: stu.id,
      studentName: stu.name,
      className: stu.className,
      date: targetDate,
      attitude: log?.attitude || "BAIK",
      teacherNote:
        log?.teacherNote ||
        (att?.checkInTime
          ? "Siswa hadir di sekolah dan mengikuti kegiatan belajar sesuai jadwal."
          : "Belum ada catatan harian khusus dari wali kelas."),
      authorName: log?.authorName || "Wali Kelas",
      attendance: att,
      learningActivities,
      updatedAt: log?.updatedAt || new Date().toISOString(),
    };
  });
}

export async function upsertDailyLog(input: {
  schoolId: string;
  studentId: string;
  date?: string;
  attitude: AttitudeLevel;
  teacherNote: string;
  authorName: string;
}): Promise<DailyLogEntry | null> {
  const date = input.date || getTodayWibDate();
  const teacherNote = sanitizeInput(input.teacherNote, 1000);
  const authorName = sanitizeInput(input.authorName, 100);
  const users = await listUsers(input.schoolId);
  const stu = users.find((u) => u.id === input.studentId);
  if (!stu) return null;

  const prisma = getPrisma();
  if (prisma) {
    try {
      const saved = await prisma.dailyLog.upsert({
        where: { studentId_date: { studentId: input.studentId, date } },
        update: { attitude: input.attitude, teacherNote, authorName },
        create: {
          schoolId: input.schoolId,
          studentId: input.studentId,
          date,
          attitude: input.attitude,
          teacherNote,
          authorName,
        },
      });
      return {
        id: saved.id,
        schoolId: saved.schoolId,
        studentId: saved.studentId,
        studentName: stu.name,
        className: stu.className,
        date: saved.date,
        attitude: saved.attitude,
        teacherNote: saved.teacherNote,
        authorName: saved.authorName,
        updatedAt: saved.updatedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma upsertDailyLog fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.dailyLogs.findIndex(
    (l) => l.studentId === input.studentId && l.date === date
  );
  const entry: DailyLogEntry = {
    id: idx >= 0 ? store.dailyLogs[idx].id : generateId("log"),
    schoolId: input.schoolId,
    studentId: input.studentId,
    studentName: stu.name,
    className: stu.className,
    date,
    attitude: input.attitude,
    teacherNote,
    authorName,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) store.dailyLogs[idx] = entry;
  else store.dailyLogs.unshift(entry);
  return entry;
}

// ---------- ANTI-BULLYING SAFE-SCHOOL ----------
export async function listBullyingReports(
  schoolId: string
): Promise<BullyingReport[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.bullyingReport.findMany({
        where: { schoolId },
        include: { reporter: true },
        orderBy: { createdAt: "desc" },
      });
      if (rows.length > 0) {
        return rows.map((r) =>
          maskBullyingReport({
            id: r.id,
            trackingCode: r.trackingCode,
            schoolId: r.schoolId,
            reporterId: r.reporterId,
            reporterName: r.isAnonymous ? null : r.reporter?.name ?? null,
            isAnonymous: r.isAnonymous,
            category: r.category,
            location: r.location,
            urgency: r.urgency,
            chronology: r.chronology,
            evidenceUrl: r.evidenceUrl,
            status: r.status,
            bkNotes: r.bkNotes,
            publicReply: r.publicReply,
            createdAt: r.createdAt.toISOString(),
            updatedAt: r.updatedAt.toISOString(),
          })
        );
      }
    } catch (e) {
      console.warn("Prisma listBullyingReports fallback:", e);
    }
  }

  return getMemStore()
    .bullyingReports.filter((r) => r.schoolId === schoolId)
    .map(maskBullyingReport)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createBullyingReport(input: {
  schoolId: string;
  reporterId?: string | null;
  reporterName?: string | null;
  isAnonymous: boolean;
  category: BullyingCategory;
  location: string;
  urgency: UrgencyLevel;
  chronology: string;
  evidenceUrl?: string | null;
}): Promise<BullyingReport> {
  const trackingCode = `SAFE-IVK-${Math.floor(1000 + Math.random() * 9000)}`;
  const location = sanitizeInput(input.location, 160);
  const chronology = sanitizeInput(input.chronology, 3000);
  const evidenceUrl = sanitizeMediaUrl(input.evidenceUrl);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.bullyingReport.create({
        data: {
          trackingCode,
          schoolId: input.schoolId,
          reporterId: input.isAnonymous ? null : input.reporterId || null,
          isAnonymous: input.isAnonymous,
          category: input.category,
          location,
          urgency: input.urgency,
          chronology,
          evidenceUrl,
          status: "DITERIMA",
          publicReply:
            "Laporan Anda telah masuk ke sistem Safe-School dan akan segera ditindaklanjuti oleh Guru BK.",
        },
      });
      return maskBullyingReport({
        id: created.id,
        trackingCode: created.trackingCode,
        schoolId: created.schoolId,
        reporterId: created.reporterId,
        reporterName: input.isAnonymous ? null : input.reporterName ?? null,
        isAnonymous: created.isAnonymous,
        category: created.category,
        location: created.location,
        urgency: created.urgency,
        chronology: created.chronology,
        evidenceUrl: created.evidenceUrl,
        status: created.status,
        bkNotes: created.bkNotes,
        publicReply: created.publicReply,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      });
    } catch (e) {
      console.warn("Prisma createBullyingReport fallback:", e);
    }
  }

  const now = new Date().toISOString();
  const report: BullyingReport = {
    id: generateId("rep"),
    trackingCode,
    schoolId: input.schoolId,
    reporterId: input.isAnonymous ? null : input.reporterId || null,
    reporterName: input.isAnonymous ? null : input.reporterName || "Siswa",
    isAnonymous: input.isAnonymous,
    category: input.category,
    location,
    urgency: input.urgency,
    chronology,
    evidenceUrl,
    status: "DITERIMA",
    bkNotes: null,
    publicReply:
      "Laporan Anda telah masuk ke sistem Safe-School dan akan segera ditindaklanjuti oleh Guru BK.",
    createdAt: now,
    updatedAt: now,
  };
  getMemStore().bullyingReports.unshift(report);
  return maskBullyingReport(report);
}

export async function updateBullyingReport(
  id: string,
  patch: { status?: ReportStatus; bkNotes?: string; publicReply?: string }
): Promise<BullyingReport | null> {
  const clean = {
    ...(patch.status ? { status: patch.status } : {}),
    ...(patch.bkNotes !== undefined
      ? { bkNotes: sanitizeInput(patch.bkNotes, 2000) }
      : {}),
    ...(patch.publicReply !== undefined
      ? { publicReply: sanitizeInput(patch.publicReply, 1500) }
      : {}),
  };

  const prisma = getPrisma();
  if (prisma) {
    try {
      const updated = await prisma.bullyingReport.update({
        where: { id },
        data: clean,
      });
      return maskBullyingReport({
        id: updated.id,
        trackingCode: updated.trackingCode,
        schoolId: updated.schoolId,
        reporterId: updated.reporterId,
        reporterName: null,
        isAnonymous: updated.isAnonymous,
        category: updated.category,
        location: updated.location,
        urgency: updated.urgency,
        chronology: updated.chronology,
        evidenceUrl: updated.evidenceUrl,
        status: updated.status,
        bkNotes: updated.bkNotes,
        publicReply: updated.publicReply,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      });
    } catch (e) {
      console.warn("Prisma updateBullyingReport fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.bullyingReports.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  store.bullyingReports[idx] = {
    ...store.bullyingReports[idx],
    ...clean,
    updatedAt: new Date().toISOString(),
  };
  return maskBullyingReport(store.bullyingReports[idx]);
}

export async function trackBullyingReport(
  trackingCode: string
): Promise<
  Pick<
    BullyingReport,
    | "trackingCode"
    | "category"
    | "urgency"
    | "status"
    | "publicReply"
    | "createdAt"
    | "updatedAt"
  > | null
> {
  const cleanCode = sanitizeInput(trackingCode, 30).toUpperCase();
  const prisma = getPrisma();
  if (prisma) {
    try {
      const row = await prisma.bullyingReport.findUnique({
        where: { trackingCode: cleanCode },
      });
      if (row) {
        return {
          trackingCode: row.trackingCode,
          category: row.category,
          urgency: row.urgency,
          status: row.status,
          publicReply: row.publicReply,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (e) {
      console.warn("Prisma trackBullyingReport fallback:", e);
    }
  }

  const found = getMemStore().bullyingReports.find(
    (r) => r.trackingCode.toUpperCase() === cleanCode
  );
  if (!found) return null;
  return {
    trackingCode: found.trackingCode,
    category: found.category,
    urgency: found.urgency,
    status: found.status,
    publicReply: found.publicReply,
    createdAt: found.createdAt,
    updatedAt: found.updatedAt,
  };
}

// ---------- RUANG CHAT & DISKUSI (WHATSAPP + GOOGLE CLASSROOM) ----------
function parseReadBy(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function ensureDefaultChatRooms(params: {
  schoolId: string;
  role?: UserRole;
  className?: string | null;
}) {
  const canonicalSchoolId = await resolveCanonicalSchoolId(params.schoolId);
  const school = await getSchoolById(canonicalSchoolId);
  const shortName = school?.shortName || "Sekolah";
  const classClean = (params.className || "").trim();

  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.chatRoom.findMany({
        where: {
          OR: [{ schoolId: canonicalSchoolId }, { type: "CROSS_NAGARI" }],
        },
      });

      const ensureRoom = async (
        type: ChatRoomType,
        name: string,
        description: string,
        roomSchoolId: string | null,
        className?: string | null
      ) => {
        const found = existing.find(
          (r) =>
            r.type === type &&
            r.schoolId === roomSchoolId &&
            (className
              ? (r.className || "").toLowerCase() === className.toLowerCase()
              : true)
        );
        if (found) return;
        await prisma.chatRoom.create({
          data: {
            schoolId: roomSchoolId,
            type,
            name,
            description,
            className: className || null,
          },
        });
      };

      await ensureRoom(
        "SCHOOL_FORUM",
        `Forum Umum ${shortName}`,
        "Pengumuman resmi sekolah, agenda kegiatan, dan informasi warga sekolah",
        canonicalSchoolId
      );
      if (classClean && params.role === "STUDENT") {
        await ensureRoom(
          "CLASS_GROUP",
          `Grup Kelas ${classClean}`,
          `Diskusi tugas & materi kelas ${classClean} — ${shortName}`,
          canonicalSchoolId,
          classClean
        );
      } else {
        await ensureRoom(
          "CLASS_GROUP",
          `Forum Belajar ${shortName}`,
          "Tanya jawab pelajaran & pengingat tugas bersama guru dan siswa",
          canonicalSchoolId,
          "Umum"
        );
      }
      await ensureRoom(
        "STAFF_ROOM",
        `Koordinasi Guru & Kepsek`,
        "Ruang koordinasi internal Guru, Wali Kelas, Tata Usaha, BK & Kepala Sekolah",
        canonicalSchoolId
      );
      await ensureRoom(
        "CROSS_NAGARI",
        "Forum Lintas Nagari IV Koto",
        "Koordinasi antar Kepala Sekolah, Admin Nagari, Pak Camat & Tim KKN UGM",
        null
      );
      return;
    } catch (e) {
      console.warn("Prisma ensureDefaultChatRooms fallback:", e);
    }
  }

  const store = getMemStore();
  const ensureMem = (
    type: ChatRoomType,
    name: string,
    description: string,
    roomSchoolId: string | null,
    className?: string | null
  ) => {
    const found = store.chatRooms.find(
      (r) =>
        r.type === type &&
        r.schoolId === roomSchoolId &&
        (className
          ? (r.className || "").toLowerCase() === className.toLowerCase()
          : true)
    );
    if (found) return;
    store.chatRooms.push({
      id: generateId("room"),
      schoolId: roomSchoolId,
      type,
      name,
      description,
      className: className || null,
      updatedAt: new Date().toISOString(),
    });
  };
  ensureMem(
    "SCHOOL_FORUM",
    `Forum Umum ${shortName}`,
    "Pengumuman resmi sekolah, agenda kegiatan, dan informasi warga sekolah",
    canonicalSchoolId
  );
  ensureMem(
    "CLASS_GROUP",
    classClean ? `Grup Kelas ${classClean}` : `Forum Belajar ${shortName}`,
    "Diskusi tugas & materi pelajaran bersama guru dan teman sekelas",
    canonicalSchoolId,
    classClean || "Umum"
  );
  ensureMem(
    "STAFF_ROOM",
    "Koordinasi Guru & Kepsek",
    "Ruang koordinasi internal Guru, Wali Kelas, Tata Usaha & Kepala Sekolah",
    canonicalSchoolId
  );
  ensureMem(
    "CROSS_NAGARI",
    "Forum Lintas Nagari IV Koto",
    "Koordinasi antar Kepala Sekolah, Admin Nagari, Pak Camat & Tim KKN UGM",
    null
  );
}

export async function listChatRooms(params: {
  schoolId: string;
  userId: string;
  role: UserRole;
  className?: string | null;
}): Promise<ChatRoom[]> {
  const canonicalSchoolId = await resolveCanonicalSchoolId(params.schoolId);
  await ensureDefaultChatRooms({
    schoolId: canonicalSchoolId,
    role: params.role,
    className: params.className,
  });

  const isAdminOrSuper =
    params.role === "ADMIN" || params.role === "SUPER_ADMIN";
  const isStaff = params.role !== "STUDENT";

  const directoryUsers = await listChatDirectory(canonicalSchoolId);

  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.chatRoom.findMany({
        where: {
          OR: [
            { schoolId: canonicalSchoolId },
            { type: "CROSS_NAGARI" },
            {
              type: "DIRECT",
              OR: [
                { dmParticipantA: params.userId },
                { dmParticipantB: params.userId },
              ],
            },
          ],
        },
        include: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 40,
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      return rows
        .filter((r) => {
          if (r.type === "MEETING_CHAT") return false;
          if (r.type === "STAFF_ROOM" && !isStaff) return false;
          if (r.type === "CROSS_NAGARI" && !isAdminOrSuper) return false;
          if (r.type === "DIRECT") {
            return (
              r.dmParticipantA === params.userId ||
              r.dmParticipantB === params.userId
            );
          }
          return true;
        })
        .map((r) => {
          const peerId =
            r.type === "DIRECT"
              ? r.dmParticipantA === params.userId
                ? r.dmParticipantB
                : r.dmParticipantA
              : null;
          const peer = peerId
            ? directoryUsers.find((u) => u.id === peerId) || null
            : null;
          const latest = r.messages[0] || null;
          const unreadCount = r.messages.filter((m) => {
            if (m.senderId === params.userId) return false;
            return !parseReadBy(m.readBy).includes(params.userId);
          }).length;
          const pinnedCount = r.messages.filter((m) => m.isPinned).length;

          return {
            id: r.id,
            schoolId: r.schoolId,
            type: r.type,
            name: peer ? peer.name : r.name,
            description: peer
              ? `${peer.className || peer.role}`
              : r.description,
            className: r.className,
            dmParticipantA: r.dmParticipantA,
            dmParticipantB: r.dmParticipantB,
            peerUser: peer
              ? {
                  id: peer.id,
                  name: peer.name,
                  role: peer.role,
                  className: peer.className,
                  identifier: peer.identifier,
                }
              : null,
            lastMessage: latest
              ? {
                  content: latest.content,
                  senderName: latest.senderName,
                  createdAt: latest.createdAt.toISOString(),
                }
              : null,
            unreadCount,
            pinnedCount,
            updatedAt: r.updatedAt.toISOString(),
          };
        });
    } catch (e) {
      console.warn("Prisma listChatRooms fallback:", e);
    }
  }

  const store = getMemStore();
  return store.chatRooms
    .filter((r) => {
      if (r.type === "MEETING_CHAT") return false;
      if (r.type === "STAFF_ROOM" && !isStaff) return false;
      if (r.type === "CROSS_NAGARI" && !isAdminOrSuper) return false;
      if (r.type === "DIRECT") {
        return (
          r.dmParticipantA === params.userId ||
          r.dmParticipantB === params.userId
        );
      }
      return r.schoolId === canonicalSchoolId || r.type === "CROSS_NAGARI";
    })
    .map((r) => {
      const msgs = store.chatMessages
        .filter((m) => m.roomId === r.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latest = msgs[0] || null;
      const peerId =
        r.type === "DIRECT"
          ? r.dmParticipantA === params.userId
            ? r.dmParticipantB
            : r.dmParticipantA
          : null;
      const peer = peerId
        ? directoryUsers.find((u) => u.id === peerId) || null
        : null;
      const unreadCount = msgs.filter(
        (m) => m.senderId !== params.userId && !m.readBy.includes(params.userId)
      ).length;
      return {
        ...r,
        name: peer ? peer.name : r.name,
        peerUser: peer
          ? {
              id: peer.id,
              name: peer.name,
              role: peer.role,
              className: peer.className,
              identifier: peer.identifier,
            }
          : null,
        lastMessage: latest
          ? {
              content: latest.content,
              senderName: latest.senderName,
              createdAt: latest.createdAt,
            }
          : null,
        unreadCount,
        pinnedCount: msgs.filter((m) => m.isPinned).length,
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createOrOpenChatRoom(input: {
  schoolId?: string | null;
  type: ChatRoomType;
  name?: string;
  description?: string;
  className?: string;
  createdById?: string;
  dmParticipantA?: string;
  dmParticipantB?: string;
}): Promise<ChatRoom> {
  const canonicalSchoolId = input.schoolId
    ? await resolveCanonicalSchoolId(input.schoolId)
    : null;
  const prisma = getPrisma();

  if (
    input.type === "DIRECT" &&
    input.dmParticipantA &&
    input.dmParticipantB
  ) {
    const [pA, pB] = [input.dmParticipantA, input.dmParticipantB].sort();
    if (prisma) {
      try {
        const existing = await prisma.chatRoom.findFirst({
          where: {
            type: "DIRECT",
            OR: [
              { dmParticipantA: pA, dmParticipantB: pB },
              { dmParticipantA: pB, dmParticipantB: pA },
            ],
          },
        });
        if (existing) {
          return {
            id: existing.id,
            schoolId: existing.schoolId,
            type: existing.type,
            name: existing.name,
            description: existing.description,
            dmParticipantA: existing.dmParticipantA,
            dmParticipantB: existing.dmParticipantB,
            unreadCount: 0,
            updatedAt: existing.updatedAt.toISOString(),
          };
        }
        const created = await prisma.chatRoom.create({
          data: {
            schoolId: canonicalSchoolId,
            type: "DIRECT",
            name: sanitizeInput(input.name || "Pesan Langsung", 100),
            description: "Pesan langsung warga sekolah",
            dmParticipantA: pA,
            dmParticipantB: pB,
            createdById: input.createdById || pA,
          },
        });
        return {
          id: created.id,
          schoolId: created.schoolId,
          type: created.type,
          name: created.name,
          description: created.description,
          dmParticipantA: created.dmParticipantA,
          dmParticipantB: created.dmParticipantB,
          unreadCount: 0,
          updatedAt: created.updatedAt.toISOString(),
        };
      } catch (e) {
        console.warn("Prisma createOrOpenChatRoom DM fallback:", e);
      }
    }

    const store = getMemStore();
    const existingMem = store.chatRooms.find(
      (r) =>
        r.type === "DIRECT" &&
        ((r.dmParticipantA === pA && r.dmParticipantB === pB) ||
          (r.dmParticipantA === pB && r.dmParticipantB === pA))
    );
    if (existingMem) {
      return { ...existingMem, unreadCount: 0 };
    }
    const createdMem: StoredChatRoom = {
      id: generateId("dm"),
      schoolId: canonicalSchoolId,
      type: "DIRECT",
      name: sanitizeInput(input.name || "Pesan Langsung", 100),
      description: "Pesan langsung warga sekolah",
      dmParticipantA: pA,
      dmParticipantB: pB,
      updatedAt: new Date().toISOString(),
    };
    store.chatRooms.unshift(createdMem);
    return { ...createdMem, unreadCount: 0 };
  }

  const name = sanitizeInput(input.name || "Grup Diskusi Baru", 120);
  const description = input.description
    ? sanitizeInput(input.description, 300)
    : "Saluran diskusi sekolah";
  const className = input.className ? sanitizeInput(input.className, 60) : null;

  if (prisma) {
    try {
      const created = await prisma.chatRoom.create({
        data: {
          schoolId: input.type === "CROSS_NAGARI" ? null : canonicalSchoolId,
          type: input.type,
          name,
          description,
          className,
          createdById: input.createdById || null,
        },
      });
      return {
        id: created.id,
        schoolId: created.schoolId,
        type: created.type,
        name: created.name,
        description: created.description,
        className: created.className,
        unreadCount: 0,
        updatedAt: created.updatedAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma createOrOpenChatRoom fallback:", e);
    }
  }

  const room: StoredChatRoom = {
    id: generateId("room"),
    schoolId: input.type === "CROSS_NAGARI" ? null : canonicalSchoolId,
    type: input.type,
    name,
    description,
    className,
    updatedAt: new Date().toISOString(),
  };
  getMemStore().chatRooms.unshift(room);
  return { ...room, unreadCount: 0 };
}

export async function listChatMessages(
  roomId: string,
  viewerUserId?: string
): Promise<RoomChatMessage[]> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.chatMessage.findMany({
        where: { roomId },
        orderBy: { createdAt: "asc" },
      });

      if (viewerUserId) {
        const unreadRows = rows.filter(
          (m) =>
            m.senderId !== viewerUserId &&
            !parseReadBy(m.readBy).includes(viewerUserId)
        );
        if (unreadRows.length > 0) {
          await Promise.all(
            unreadRows.map((m) => {
              const nextRead = Array.from(
                new Set([...parseReadBy(m.readBy), viewerUserId])
              );
              return prisma.chatMessage
                .update({
                  where: { id: m.id },
                  data: { readBy: JSON.stringify(nextRead) },
                })
                .catch(() => {});
            })
          );
        }
      }

      return rows.map((m) => ({
        id: m.id,
        roomId: m.roomId,
        schoolId: m.schoolId,
        senderId: m.senderId,
        senderName: m.senderName,
        senderRole: m.senderRole,
        content: m.content,
        attachmentUrl: m.attachmentUrl,
        attachmentName: m.attachmentName,
        replyToId: m.replyToId,
        replyToSender: m.replyToSender,
        replyToPreview: m.replyToPreview,
        isPinned: m.isPinned,
        readBy: viewerUserId
          ? Array.from(new Set([...parseReadBy(m.readBy), viewerUserId]))
          : parseReadBy(m.readBy),
        createdAt: m.createdAt.toISOString(),
      }));
    } catch (e) {
      console.warn("Prisma listChatMessages fallback:", e);
    }
  }

  const msgs = getMemStore()
    .chatMessages.filter((m) => m.roomId === roomId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (viewerUserId) {
    for (const m of msgs) {
      if (m.senderId !== viewerUserId && !m.readBy.includes(viewerUserId)) {
        m.readBy.push(viewerUserId);
      }
    }
  }
  return msgs;
}

export async function sendChatMessage(input: {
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
}): Promise<RoomChatMessage> {
  const content = sanitizeInput(input.content, 4000);
  const senderName = sanitizeInput(input.senderName, 120);
  const attachmentUrl = input.attachmentUrl
    ? sanitizeMediaUrl(input.attachmentUrl)
    : null;
  const attachmentName = input.attachmentName
    ? sanitizeInput(input.attachmentName, 140)
    : null;
  const readByInit = [input.senderId];

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.chatMessage.create({
        data: {
          roomId: input.roomId,
          schoolId: input.schoolId || null,
          senderId: input.senderId,
          senderName,
          senderRole: input.senderRole,
          content,
          attachmentUrl,
          attachmentName,
          replyToId: input.replyToId || null,
          replyToSender: input.replyToSender
            ? sanitizeInput(input.replyToSender, 100)
            : null,
          replyToPreview: input.replyToPreview
            ? sanitizeInput(input.replyToPreview, 140)
            : null,
          readBy: JSON.stringify(readByInit),
        },
      });
      await prisma.chatRoom
        .update({
          where: { id: input.roomId },
          data: { updatedAt: new Date() },
        })
        .catch(() => {});
      return {
        id: created.id,
        roomId: created.roomId,
        schoolId: created.schoolId,
        senderId: created.senderId,
        senderName: created.senderName,
        senderRole: created.senderRole,
        content: created.content,
        attachmentUrl: created.attachmentUrl,
        attachmentName: created.attachmentName,
        replyToId: created.replyToId,
        replyToSender: created.replyToSender,
        replyToPreview: created.replyToPreview,
        isPinned: created.isPinned,
        readBy: readByInit,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma sendChatMessage fallback:", e);
    }
  }

  const msg: RoomChatMessage = {
    id: generateId("msg"),
    roomId: input.roomId,
    schoolId: input.schoolId || null,
    senderId: input.senderId,
    senderName,
    senderRole: input.senderRole,
    content,
    attachmentUrl,
    attachmentName,
    replyToId: input.replyToId || null,
    replyToSender: input.replyToSender || null,
    replyToPreview: input.replyToPreview || null,
    isPinned: false,
    readBy: readByInit,
    createdAt: new Date().toISOString(),
  };
  const store = getMemStore();
  store.chatMessages.push(msg);
  const roomIdx = store.chatRooms.findIndex((r) => r.id === input.roomId);
  if (roomIdx >= 0) {
    store.chatRooms[roomIdx].updatedAt = msg.createdAt;
  }
  return msg;
}

export async function togglePinChatMessage(
  id: string
): Promise<RoomChatMessage | null> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.chatMessage.findUnique({ where: { id } });
      if (!existing) return null;
      const updated = await prisma.chatMessage.update({
        where: { id },
        data: { isPinned: !existing.isPinned },
      });
      return {
        id: updated.id,
        roomId: updated.roomId,
        schoolId: updated.schoolId,
        senderId: updated.senderId,
        senderName: updated.senderName,
        senderRole: updated.senderRole,
        content: updated.content,
        attachmentUrl: updated.attachmentUrl,
        attachmentName: updated.attachmentName,
        replyToId: updated.replyToId,
        replyToSender: updated.replyToSender,
        replyToPreview: updated.replyToPreview,
        isPinned: updated.isPinned,
        readBy: parseReadBy(updated.readBy),
        createdAt: updated.createdAt.toISOString(),
      };
    } catch (e) {
      console.warn("Prisma togglePinChatMessage fallback:", e);
    }
  }

  const store = getMemStore();
  const idx = store.chatMessages.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  store.chatMessages[idx].isPinned = !store.chatMessages[idx].isPinned;
  return store.chatMessages[idx];
}

export async function deleteChatMessage(id: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.chatMessage.delete({ where: { id } });
      return true;
    } catch (e) {
      console.warn("Prisma deleteChatMessage fallback:", e);
    }
  }
  const store = getMemStore();
  const before = store.chatMessages.length;
  store.chatMessages = store.chatMessages.filter((m) => m.id !== id);
  return store.chatMessages.length < before;
}

export async function listChatDirectory(schoolId: string): Promise<User[]> {
  const canonicalSchoolId = await resolveCanonicalSchoolId(schoolId).catch(
    () => schoolId
  );
  const prisma = getPrisma();
  if (prisma) {
    try {
      const rows = await prisma.user.findMany({
        where: {
          OR: [{ schoolId: canonicalSchoolId }, { role: "SUPER_ADMIN" }],
        },
        orderBy: [{ role: "asc" }, { name: "asc" }],
      });
      return rows.map((r) => ({
        id: r.id,
        schoolId: r.schoolId,
        role: r.role,
        name: r.name,
        identifier: r.identifier,
        gender: r.gender,
        className: r.className,
        faceRegistered: r.faceRegistered,
        facePhotoUrl: r.facePhotoUrl,
        faceAngles: r.faceAngles,
      }));
    } catch (e) {
      console.warn("Prisma listChatDirectory fallback:", e);
    }
  }

  return getMemStore()
    .users.filter(
      (u) => u.schoolId === canonicalSchoolId || u.role === "SUPER_ADMIN"
    )
    .map(sanitizeUser);
}

// ---------- EDUMET VIDEO CONFERENCE (GOOGLE MEET / ZOOM MANDIRI) ----------
export async function listMeetingRooms(
  schoolId: string,
  code?: string
): Promise<MeetingRoom[]> {
  const canonicalSchoolId = await resolveCanonicalSchoolId(schoolId).catch(
    () => schoolId
  );
  const schools = await listSchools();

  const prisma = getPrisma();
  if (prisma) {
    try {
      const staleCutoff = new Date(Date.now() - 45000);
      const rows = await prisma.meetingRoom.findMany({
        where: code
          ? { code: code.trim().toUpperCase() }
          : {
              OR: [
                { schoolId: canonicalSchoolId },
                { targetAudience: "LINTAS_NAGARI" },
              ],
            },
        include: {
          participants: {
            orderBy: { joinedAt: "asc" },
          },
        },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        take: 25,
      });

      return rows.map((r) => ({
        id: r.id,
        schoolId: r.schoolId,
        schoolName: schools.find((s) => s.id === r.schoolId)?.shortName,
        code: r.code,
        title: r.title,
        description: r.description,
        targetAudience: r.targetAudience,
        targetClass: r.targetClass,
        hostId: r.hostId,
        hostName: r.hostName,
        status: r.status,
        scheduledAt: r.scheduledAt,
        startedAt: r.startedAt.toISOString(),
        endedAt: r.endedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        participants: r.participants
          .filter((p) => p.lastSeenAt >= staleCutoff)
          .map((p) => ({
            id: p.id,
            roomId: p.roomId,
            userId: p.userId,
            userName: p.userName,
            userRole: p.userRole,
            isMuted: p.isMuted,
            isCameraOff: p.isCameraOff,
            isHandRaised: p.isHandRaised,
            isScreenSharing: p.isScreenSharing,
            joinedAt: p.joinedAt.toISOString(),
            lastSeenAt: p.lastSeenAt.toISOString(),
          })),
      }));
    } catch (e) {
      console.warn("Prisma listMeetingRooms fallback:", e);
    }
  }

  const now = Date.now();
  return getMemStore()
    .meetingRooms.filter((r) =>
      code
        ? r.code.toUpperCase() === code.trim().toUpperCase()
        : r.schoolId === canonicalSchoolId || r.targetAudience === "LINTAS_NAGARI"
    )
    .map((r) => ({
      ...r,
      participants: r.participants.filter(
        (p) => now - new Date(p.lastSeenAt).getTime() < 45000
      ),
    }));
}

export async function createMeetingRoom(input: {
  schoolId: string;
  title: string;
  description?: string;
  targetAudience: MeetingTarget;
  targetClass?: string;
  hostId: string;
  hostName: string;
  hostRole?: UserRole;
  status?: MeetingStatus;
  scheduledAt?: string;
}): Promise<MeetingRoom> {
  const canonicalSchoolId = await resolveCanonicalSchoolId(input.schoolId);
  const title = sanitizeInput(input.title, 160);
  const description = input.description
    ? sanitizeInput(input.description, 400)
    : null;
  const targetClass = input.targetClass
    ? sanitizeInput(input.targetClass, 60)
    : null;
  const hostName = sanitizeInput(input.hostName, 120);
  const codeNum = Math.floor(100 + Math.random() * 900);
  const codeSuffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  const code = `IVK-MEET-${codeNum}${codeSuffix}`;
  const status: MeetingStatus = input.status === "SCHEDULED" ? "SCHEDULED" : "LIVE";

  const prisma = getPrisma();
  if (prisma) {
    try {
      const created = await prisma.meetingRoom.create({
        data: {
          schoolId: canonicalSchoolId,
          code,
          title,
          description,
          targetAudience: input.targetAudience || "SELURUH_SEKOLAH",
          targetClass,
          hostId: input.hostId,
          hostName,
          status,
          scheduledAt: input.scheduledAt || null,
          participants: {
            create: {
              userId: input.hostId,
              userName: hostName,
              userRole: input.hostRole || "TEACHER",
            },
          },
        },
        include: { participants: true },
      });

      // Create dedicated in-meeting chat room so chat in meeting is persisted in Neon DB
      await prisma.chatRoom
        .create({
          data: {
            id: `mchat-${created.id}`,
            schoolId: canonicalSchoolId,
            type: "MEETING_CHAT",
            name: `Chat Rapat: ${title}`,
            createdById: input.hostId,
          },
        })
        .catch(() => {});

      return {
        id: created.id,
        schoolId: created.schoolId,
        code: created.code,
        title: created.title,
        description: created.description,
        targetAudience: created.targetAudience,
        targetClass: created.targetClass,
        hostId: created.hostId,
        hostName: created.hostName,
        status: created.status,
        scheduledAt: created.scheduledAt,
        startedAt: created.startedAt.toISOString(),
        endedAt: created.endedAt?.toISOString() ?? null,
        createdAt: created.createdAt.toISOString(),
        participants: created.participants.map((p) => ({
          id: p.id,
          roomId: p.roomId,
          userId: p.userId,
          userName: p.userName,
          userRole: p.userRole,
          isMuted: p.isMuted,
          isCameraOff: p.isCameraOff,
          isHandRaised: p.isHandRaised,
          isScreenSharing: p.isScreenSharing,
          joinedAt: p.joinedAt.toISOString(),
          lastSeenAt: p.lastSeenAt.toISOString(),
        })),
      };
    } catch (e) {
      console.warn("Prisma createMeetingRoom fallback:", e);
    }
  }

  const nowIso = new Date().toISOString();
  const roomId = generateId("meet");
  const room: MeetingRoom = {
    id: roomId,
    schoolId: canonicalSchoolId,
    code,
    title,
    description,
    targetAudience: input.targetAudience || "SELURUH_SEKOLAH",
    targetClass,
    hostId: input.hostId,
    hostName,
    status,
    scheduledAt: input.scheduledAt || null,
    startedAt: nowIso,
    endedAt: null,
    createdAt: nowIso,
    participants: [
      {
        id: generateId("mp"),
        roomId,
        userId: input.hostId,
        userName: hostName,
        userRole: input.hostRole || "TEACHER",
        isMuted: false,
        isCameraOff: false,
        isHandRaised: false,
        isScreenSharing: false,
        joinedAt: nowIso,
        lastSeenAt: nowIso,
      },
    ],
  };
  const store = getMemStore();
  store.meetingRooms.unshift(room);
  store.chatRooms.push({
    id: `mchat-${roomId}`,
    schoolId: canonicalSchoolId,
    type: "MEETING_CHAT",
    name: `Chat Rapat: ${title}`,
    updatedAt: nowIso,
  });
  return room;
}

export async function updateMeetingRoomAction(
  roomId: string,
  payload: {
    action: "JOIN" | "HEARTBEAT" | "UPDATE_STATE" | "LEAVE" | "END_MEETING";
    userId: string;
    userName: string;
    userRole?: UserRole;
    isMuted?: boolean;
    isCameraOff?: boolean;
    isHandRaised?: boolean;
    isScreenSharing?: boolean;
  }
): Promise<MeetingRoom | null> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.meetingRoom.findUnique({
        where: { id: roomId },
      });
      if (!existing) return null;

      if (payload.action === "END_MEETING") {
        await prisma.meetingRoom.update({
          where: { id: roomId },
          data: { status: "ENDED", endedAt: new Date() },
        });
        await prisma.meetingParticipant.deleteMany({ where: { roomId } });
      } else if (payload.action === "LEAVE") {
        await prisma.meetingParticipant
          .delete({
            where: {
              roomId_userId: { roomId, userId: payload.userId },
            },
          })
          .catch(() => {});
      } else {
        if (existing.status === "SCHEDULED" && payload.action === "JOIN") {
          await prisma.meetingRoom.update({
            where: { id: roomId },
            data: { status: "LIVE", startedAt: new Date() },
          });
        }
        await prisma.meetingParticipant.upsert({
          where: {
            roomId_userId: { roomId, userId: payload.userId },
          },
          update: {
            userName: sanitizeInput(payload.userName, 120),
            ...(payload.userRole ? { userRole: payload.userRole } : {}),
            ...(payload.isMuted !== undefined
              ? { isMuted: payload.isMuted }
              : {}),
            ...(payload.isCameraOff !== undefined
              ? { isCameraOff: payload.isCameraOff }
              : {}),
            ...(payload.isHandRaised !== undefined
              ? { isHandRaised: payload.isHandRaised }
              : {}),
            ...(payload.isScreenSharing !== undefined
              ? { isScreenSharing: payload.isScreenSharing }
              : {}),
            lastSeenAt: new Date(),
          },
          create: {
            roomId,
            userId: payload.userId,
            userName: sanitizeInput(payload.userName, 120),
            userRole: payload.userRole || "STUDENT",
            isMuted: Boolean(payload.isMuted),
            isCameraOff: Boolean(payload.isCameraOff),
            isHandRaised: Boolean(payload.isHandRaised),
            isScreenSharing: Boolean(payload.isScreenSharing),
          },
        });
      }

      const refreshed = await prisma.meetingRoom.findUnique({
        where: { id: roomId },
        include: { participants: { orderBy: { joinedAt: "asc" } } },
      });
      if (!refreshed) return null;
      const staleCutoff = new Date(Date.now() - 45000);
      return {
        id: refreshed.id,
        schoolId: refreshed.schoolId,
        code: refreshed.code,
        title: refreshed.title,
        description: refreshed.description,
        targetAudience: refreshed.targetAudience,
        targetClass: refreshed.targetClass,
        hostId: refreshed.hostId,
        hostName: refreshed.hostName,
        status: refreshed.status,
        scheduledAt: refreshed.scheduledAt,
        startedAt: refreshed.startedAt.toISOString(),
        endedAt: refreshed.endedAt?.toISOString() ?? null,
        createdAt: refreshed.createdAt.toISOString(),
        participants: refreshed.participants
          .filter((p) => p.lastSeenAt >= staleCutoff)
          .map((p) => ({
            id: p.id,
            roomId: p.roomId,
            userId: p.userId,
            userName: p.userName,
            userRole: p.userRole,
            isMuted: p.isMuted,
            isCameraOff: p.isCameraOff,
            isHandRaised: p.isHandRaised,
            isScreenSharing: p.isScreenSharing,
            joinedAt: p.joinedAt.toISOString(),
            lastSeenAt: p.lastSeenAt.toISOString(),
          })),
      };
    } catch (e) {
      console.warn("Prisma updateMeetingRoomAction fallback:", e);
    }
  }

  const store = getMemStore();
  const room = store.meetingRooms.find((r) => r.id === roomId);
  if (!room) return null;
  const nowIso = new Date().toISOString();
  if (payload.action === "END_MEETING") {
    room.status = "ENDED";
    room.endedAt = nowIso;
    room.participants = [];
  } else if (payload.action === "LEAVE") {
    room.participants = room.participants.filter(
      (p) => p.userId !== payload.userId
    );
  } else {
    if (room.status === "SCHEDULED" && payload.action === "JOIN") {
      room.status = "LIVE";
      room.startedAt = nowIso;
    }
    const idx = room.participants.findIndex((p) => p.userId === payload.userId);
    if (idx >= 0) {
      room.participants[idx] = {
        ...room.participants[idx],
        ...(payload.isMuted !== undefined ? { isMuted: payload.isMuted } : {}),
        ...(payload.isCameraOff !== undefined
          ? { isCameraOff: payload.isCameraOff }
          : {}),
        ...(payload.isHandRaised !== undefined
          ? { isHandRaised: payload.isHandRaised }
          : {}),
        ...(payload.isScreenSharing !== undefined
          ? { isScreenSharing: payload.isScreenSharing }
          : {}),
        lastSeenAt: nowIso,
      };
    } else {
      room.participants.push({
        id: generateId("mp"),
        roomId,
        userId: payload.userId,
        userName: payload.userName,
        userRole: payload.userRole || "STUDENT",
        isMuted: Boolean(payload.isMuted),
        isCameraOff: Boolean(payload.isCameraOff),
        isHandRaised: Boolean(payload.isHandRaised),
        isScreenSharing: Boolean(payload.isScreenSharing),
        joinedAt: nowIso,
        lastSeenAt: nowIso,
      });
    }
  }
  return room;
}

export async function deleteMeetingRoom(roomId: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      await prisma.meetingRoom.delete({ where: { id: roomId } });
      return true;
    } catch (e) {
      console.warn("Prisma deleteMeetingRoom fallback:", e);
    }
  }
  const store = getMemStore();
  const before = store.meetingRooms.length;
  store.meetingRooms = store.meetingRooms.filter((r) => r.id !== roomId);
  return store.meetingRooms.length < before;
}
