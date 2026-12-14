import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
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
  ChatMessage,
  ChatRoom,
  ChatRoomType,
  CheckInStatus,
  CheckOutStatus,
  Course,
  DailyLogEntry,
  FaceScanResult,
  Gender,
  MeetingRoom,
  MeetingStatus,
  MeetingTarget,
  ReportStatus,
  ResetRequest,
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

const OFFLINE_CACHE_KEY = "edukoto_offline_state_v3";
const TOKEN_KEY = "edukoto_auth_token_v2";

interface OfflineState {
  schools: School[];
  activities: SchoolActivity[];
  users: User[];
  attendances: AttendanceRecord[];
  courses: Course[];
  dailyLogs: DailyLogEntry[];
  bullyingReports: BullyingReport[];
  resetRequests: ResetRequest[];
  studentRegRequests: (StudentRegistrationRequest & { password?: string })[];
  releases: SystemRelease[];
  chatRooms?: ChatRoom[];
  chatMessages?: RoomChatMessage[];
  meetingRooms?: MeetingRoom[];
}

let inMemoryToken: string | null = null;
let lastSyncSource: "cloud" | "offline" = "cloud";

export function setApiAuthToken(token: string | null) {
  inMemoryToken = token;
  if (token) {
    AsyncStorage.setItem(TOKEN_KEY, token).catch(() => {});
  } else {
    AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  }
}

export async function loadApiAuthToken(): Promise<string | null> {
  if (inMemoryToken) return inMemoryToken;
  try {
    inMemoryToken = await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    inMemoryToken = null;
  }
  return inMemoryToken;
}

function resolveApiBase(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit && explicit.trim().length > 0) {
    return explicit.replace(/\/$/, "");
  }
  if (Platform.OS === "web") {
    return "";
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:8081`;
  }
  return "";
}

export function getSyncSource(): "cloud" | "offline" {
  return lastSyncSource;
}

function parseTimeToSec(t: string): { formatted: string; seconds: number } {
  const parts = (t || "07:30:00")
    .trim()
    .split(":")
    .map((x) => Number.parseInt(x, 10) || 0);
  const h = Math.min(23, Math.max(0, parts[0] ?? 0));
  const m = Math.min(59, Math.max(0, parts[1] ?? 0));
  const s = Math.min(59, Math.max(0, parts[2] ?? 0));
  const pad = (n: number) => String(n).padStart(2, "0");
  return { formatted: `${pad(h)}:${pad(m)}:${pad(s)}`, seconds: h * 3600 + m * 60 + s };
}

async function getOfflineState(): Promise<OfflineState> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_CACHE_KEY);
    if (raw) {
      return JSON.parse(raw) as OfflineState;
    }
  } catch {
    // ignore
  }
  const users = buildSeedUsers();
  const initial: OfflineState = {
    schools: SEED_SCHOOLS.map((s) => ({ ...s })),
    activities: buildSeedActivities(),
    users,
    attendances: buildSeedAttendances(users),
    courses: buildSeedCourses(users),
    dailyLogs: buildSeedDailyLogs(users),
    bullyingReports: buildSeedBullyingReports(users),
    resetRequests: buildSeedResetRequests(),
    studentRegRequests: [],
    releases: [buildSeedSystemRelease()],
  };
  await AsyncStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(initial));
  return initial;
}

function euclideanVecDist(a?: number[] | null, b?: number[] | null): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) {
    return Number.POSITIVE_INFINITY;
  }
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const d = (a[i] || 0) - (b[i] || 0);
    sum += d * d;
  }
  return Math.sqrt(sum);
}

async function saveOfflineState(state: OfflineState): Promise<void> {
  try {
    await AsyncStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const base = resolveApiBase();
  if (!base && Platform.OS !== "web") {
    throw new Error("OFFLINE_FALLBACK");
  }
  const token = await loadApiAuthToken();
  const controller = new AbortController();
  // Allow generous timeout for Vercel serverless + Neon PostgreSQL cold starts
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${base}${path}`, {
      cache: "no-store",
      ...options,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `HTTP ${res.status}`);
    }
    lastSyncSource = "cloud";
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timer);
    if (
      err instanceof Error &&
      !err.message.includes("Network") &&
      !err.message.includes("Failed to fetch") &&
      !err.message.includes("AbortError") &&
      !err.message.includes("OFFLINE_FALLBACK") &&
      !err.message.includes("aborted")
    ) {
      throw err;
    }
    lastSyncSource = "offline";
    throw new Error("OFFLINE_FALLBACK");
  }
}

export const api = {
  // ---------- SCHOOLS CRUD ----------
  async listSchools(): Promise<School[]> {
    try {
      const data = await requestJson<{ schools: School[] }>("/api/schools");
      return data.schools;
    } catch {
      const state = await getOfflineState();
      return state.schools;
    }
  },

  async createSchool(input: {
    name: string;
    shortName?: string;
    level: SchoolLevel;
    nagari: string;
    address?: string;
    motto?: string;
    cutoffTime?: string;
    dismissalTime?: string;
    adminUsername?: string;
    superAdminUser?: string;
    superAdminPass?: string;
  }): Promise<{ school: School; adminUsername: string }> {
    try {
      return await requestJson<{ school: School; adminUsername: string }>(
        "/api/schools",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const adminUsername = (
        input.adminUsername ||
        input.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16)
      ).toLowerCase();
      const school: School = {
        id: `sch-${Date.now().toString(36)}`,
        code: `${adminUsername.toUpperCase().slice(0, 8)}-${Math.floor(10 + Math.random() * 89)}`,
        name: input.name,
        shortName: input.shortName || input.name,
        level: input.level,
        nagari: input.nagari,
        kecamatan: "IV Koto",
        kabupaten: "Agam",
        provinsi: "Sumatera Barat",
        address: input.address || `${input.nagari}, Kec. IV Koto, Kab. Agam`,
        motto: input.motto || "Berilmu, Berkarakter, dan Berbudaya",
        profileSummary: "",
        logoUrl: null,
        loginBgType: "DEFAULT",
        dashboardBgType: "DEFAULT",
        accentColor: "#065F46",
        cutoffTime: parseTimeToSec(input.cutoffTime || "07:30:00").formatted,
        dismissalTime: parseTimeToSec(input.dismissalTime || "13:00:00").formatted,
        adminUsername,
      };
      state.schools.push(school);
      state.users.push({
        id: `usr-adm-${Date.now().toString(36)}`,
        schoolId: school.id,
        role: "ADMIN",
        name: `Admin ${school.shortName}`,
        identifier: adminUsername,
        password: "kknugm2027*",
        gender: "LAKI_LAKI",
        className: "Kepala Sekolah & Tata Usaha",
        faceRegistered: false,
        faceAngles: 0,
      });
      await saveOfflineState(state);
      return { school, adminUsername };
    }
  },

  async updateSchool(
    schoolId: string,
    patch: Partial<School> & {
      superAdminUser?: string;
      superAdminPass?: string;
    }
  ): Promise<School> {
    try {
      const data = await requestJson<{ school: School }>(
        `/api/schools/${schoolId}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      return data.school;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = state.schools.findIndex((s) => s.id === schoolId);
      if (idx === -1) throw new Error("Sekolah tidak ditemukan");
      state.schools[idx] = { ...state.schools[idx], ...patch };
      await saveOfflineState(state);
      return state.schools[idx];
    }
  },

  async deleteSchool(
    schoolId: string,
    inlineCreds?: { superAdminUser: string; superAdminPass: string }
  ): Promise<boolean> {
    try {
      const qs = inlineCreds
        ? `?superAdminUser=${encodeURIComponent(
            inlineCreds.superAdminUser
          )}&superAdminPass=${encodeURIComponent(inlineCreds.superAdminPass)}`
        : "";
      const data = await requestJson<{ deleted: boolean }>(
        `/api/schools/${schoolId}${qs}`,
        { method: "DELETE" }
      );
      return data.deleted;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      if (state.schools.length <= 1) return false;
      state.schools = state.schools.filter((s) => s.id !== schoolId);
      await saveOfflineState(state);
      return true;
    }
  },

  // ---------- SCHOOL ACTIVITIES CRUD ----------
  async listSchoolActivities(schoolId: string): Promise<SchoolActivity[]> {
    try {
      const data = await requestJson<{ activities: SchoolActivity[] }>(
        `/api/schools/activities?schoolId=${encodeURIComponent(schoolId)}`
      );
      return data.activities;
    } catch {
      const state = await getOfflineState();
      return state.activities.filter((a) => a.schoolId === schoolId);
    }
  },

  async createSchoolActivity(input: {
    schoolId: string;
    category: ActivityCategory;
    title: string;
    description: string;
    eventDate?: string;
    location?: string;
    photoUrl?: string | null;
  }): Promise<SchoolActivity> {
    try {
      const data = await requestJson<{ activity: SchoolActivity }>(
        "/api/schools/activities",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.activity;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const item: SchoolActivity = {
        id: `act-${Date.now().toString(36)}`,
        schoolId: input.schoolId,
        category: input.category,
        title: input.title,
        description: input.description,
        eventDate: input.eventDate || getTodayWibDate(),
        location: input.location || null,
        photoUrl: input.photoUrl || null,
        createdAt: new Date().toISOString(),
      };
      state.activities.unshift(item);
      await saveOfflineState(state);
      return item;
    }
  },

  async updateSchoolActivity(
    id: string,
    patch: Partial<SchoolActivity>
  ): Promise<SchoolActivity> {
    try {
      const data = await requestJson<{ activity: SchoolActivity }>(
        `/api/schools/activities/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      return data.activity;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = state.activities.findIndex((a) => a.id === id);
      if (idx === -1) throw new Error("Kegiatan tidak ditemukan");
      state.activities[idx] = { ...state.activities[idx], ...patch };
      await saveOfflineState(state);
      return state.activities[idx];
    }
  },

  async deleteSchoolActivity(id: string): Promise<boolean> {
    try {
      const data = await requestJson<{ deleted: boolean }>(
        `/api/schools/activities/${id}`,
        { method: "DELETE" }
      );
      return data.deleted;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      state.activities = state.activities.filter((a) => a.id !== id);
      await saveOfflineState(state);
      return true;
    }
  },

  // ---------- AUTH & RESET APPROVAL WORKFLOW ----------
  async login(params: {
    schoolId: string;
    identifier?: string;
    password?: string;
    demoRole?: UserRole;
  }): Promise<{ user: User; school: School; token?: string }> {
    try {
      const data = await requestJson<{
        user: User;
        school: School;
        token: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(params),
      });
      if (data.token) setApiAuthToken(data.token);
      return data;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const selectedSchool =
        state.schools.find((s) => s.id === params.schoolId) || state.schools[0];
      if (!selectedSchool) throw new Error("Sekolah tidak ditemukan");

      let user: User | undefined;
      if (params.demoRole === "SUPER_ADMIN") {
        user = state.users.find((u) => u.role === "SUPER_ADMIN");
      } else if (params.demoRole) {
        user = state.users.find(
          (u) => u.schoolId === selectedSchool.id && u.role === params.demoRole
        );
      } else if (params.identifier) {
        const cleanId = params.identifier.trim().toLowerCase();
        user =
          state.users.find(
            (u) =>
              u.role === "SUPER_ADMIN" &&
              u.identifier.toLowerCase() === cleanId
          ) ||
          state.users.find(
            (u) =>
              u.schoolId === selectedSchool.id &&
              u.identifier.toLowerCase() === cleanId
          ) ||
          state.users.find((u) => u.identifier.toLowerCase() === cleanId);

        if (user && user.password !== params.password) {
          throw new Error("Username / NISN / Password tidak cocok.");
        }
      }
      if (!user) throw new Error("Pengguna tidak ditemukan");
      const targetSchool =
        user.role === "SUPER_ADMIN"
          ? selectedSchool
          : state.schools.find((s) => s.id === user.schoolId) || selectedSchool;
      return { user: { ...user, schoolId: targetSchool.id }, school: targetSchool };
    }
  },

  async listResetRequests(schoolId?: string): Promise<ResetRequest[]> {
    try {
      const q = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
      const data = await requestJson<{ requests: ResetRequest[] }>(
        `/api/auth/reset-requests${q}`
      );
      return data.requests;
    } catch {
      const state = await getOfflineState();
      return state.resetRequests.filter(
        (r) => !schoolId || r.schoolId === schoolId
      );
    }
  },

  async submitResetRequest(input: {
    schoolId: string;
    currentIdentifier: string;
    fullName: string;
    requestedUsername?: string;
    requestedPassword?: string;
    reason?: string;
  }): Promise<ResetRequest> {
    try {
      const data = await requestJson<{ request: ResetRequest }>(
        "/api/auth/reset-requests",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.request;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const sch = state.schools.find((s) => s.id === input.schoolId);
      const item: ResetRequest = {
        id: `rst-${Date.now().toString(36)}`,
        schoolId: input.schoolId,
        schoolName: sch?.shortName,
        currentIdentifier: input.currentIdentifier,
        fullName: input.fullName,
        requestedUsername: input.requestedUsername || null,
        hasPasswordChange: Boolean(input.requestedPassword),
        requestedPasswordHash: input.requestedPassword || null,
        reason: input.reason || null,
        status: "PENDING",
        createdAt: new Date().toISOString(),
      };
      state.resetRequests.unshift(item);
      await saveOfflineState(state);
      return item;
    }
  },

  async reviewResetRequest(
    id: string,
    decision: "APPROVED" | "REJECTED",
    reviewerName?: string
  ): Promise<ResetRequest> {
    try {
      const data = await requestJson<{ request: ResetRequest }>(
        `/api/auth/reset-requests/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ decision, reviewerName }),
        }
      );
      return data.request;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = state.resetRequests.findIndex((r) => r.id === id);
      if (idx === -1) throw new Error("Pengajuan tidak ditemukan");
      const req = state.resetRequests[idx];
      if (decision === "APPROVED") {
        const uIdx = state.users.findIndex(
          (u) =>
            u.schoolId === req.schoolId &&
            u.identifier.toLowerCase() === req.currentIdentifier.toLowerCase()
        );
        if (uIdx >= 0) {
          if (req.requestedUsername) state.users[uIdx].identifier = req.requestedUsername;
          if (req.requestedPasswordHash) state.users[uIdx].password = req.requestedPasswordHash;
        }
      }
      state.resetRequests[idx] = {
        ...req,
        status: decision,
        reviewedBy: reviewerName || "Admin",
        reviewedAt: new Date().toISOString(),
      };
      await saveOfflineState(state);
      return state.resetRequests[idx];
    }
  },

  // ---------- STUDENT SELF-REGISTRATION APPROVAL WORKFLOW ----------
  async listStudentRegRequests(
    schoolId?: string
  ): Promise<StudentRegistrationRequest[]> {
    try {
      const q = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
      const data = await requestJson<{
        requests: StudentRegistrationRequest[];
      }>(`/api/auth/register-student${q}`);
      return data.requests;
    } catch {
      const state = await getOfflineState();
      return (state.studentRegRequests || []).filter(
        (r) => !schoolId || r.schoolId === schoolId
      );
    }
  },

  async submitStudentRegRequest(input: {
    schoolId: string;
    fullName: string;
    nisn: string;
    className: string;
    gender: Gender;
    password: string;
  }): Promise<StudentRegistrationRequest> {
    try {
      const data = await requestJson<{ request: StudentRegistrationRequest }>(
        "/api/auth/register-student",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.request;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const dup = state.users.find(
        (u) =>
          u.schoolId === input.schoolId &&
          u.identifier.toLowerCase() === input.nisn.trim().toLowerCase()
      );
      if (dup) {
        throw new Error(`NISN "${input.nisn}" sudah terdaftar aktif.`);
      }
      const sch = state.schools.find((s) => s.id === input.schoolId);
      const item: StudentRegistrationRequest & { password?: string } = {
        id: `sreg-${Date.now().toString(36)}`,
        schoolId: input.schoolId,
        schoolName: sch?.shortName,
        fullName: input.fullName.trim(),
        nisn: input.nisn.trim(),
        className: input.className.trim(),
        gender: input.gender,
        password: input.password,
        status: "PENDING",
        createdAt: new Date().toISOString(),
      };
      state.studentRegRequests = [item, ...(state.studentRegRequests || [])];
      await saveOfflineState(state);
      return item;
    }
  },

  async reviewStudentRegRequest(
    id: string,
    decision: "APPROVED" | "REJECTED",
    reviewerName?: string
  ): Promise<StudentRegistrationRequest> {
    try {
      const data = await requestJson<{ request: StudentRegistrationRequest }>(
        `/api/auth/register-student/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ decision, reviewerName }),
        }
      );
      return data.request;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = (state.studentRegRequests || []).findIndex(
        (r) => r.id === id
      );
      if (idx === -1) throw new Error("Pengajuan siswa tidak ditemukan");
      const reqItem = state.studentRegRequests[idx];
      if (decision === "APPROVED") {
        state.users.push({
          id: `usr-${Date.now().toString(36)}`,
          schoolId: reqItem.schoolId,
          role: "STUDENT",
          name: reqItem.fullName,
          identifier: reqItem.nisn,
          password: reqItem.password || "edukoto123",
          gender: reqItem.gender,
          className: reqItem.className,
          faceRegistered: false,
          faceAngles: 0,
        });
      }
      state.studentRegRequests[idx] = {
        ...reqItem,
        status: decision,
        reviewedBy: reviewerName || "Admin",
        reviewedAt: new Date().toISOString(),
      };
      await saveOfflineState(state);
      return state.studentRegRequests[idx];
    }
  },

  // ---------- USERS CRUD & 3-ANGLE FACE REGISTRATION ----------
  async listUsers(schoolId: string, role?: UserRole): Promise<User[]> {
    try {
      const q = role
        ? `?schoolId=${encodeURIComponent(schoolId)}&role=${role}`
        : `?schoolId=${encodeURIComponent(schoolId)}`;
      const data = await requestJson<{ users: User[] }>(`/api/users${q}`);
      return data.users;
    } catch {
      const state = await getOfflineState();
      return state.users.filter(
        (u) => u.schoolId === schoolId && (!role || u.role === role)
      );
    }
  },

  async createUser(input: {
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
    try {
      const data = await requestJson<{ user: User }>("/api/users", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return data.user;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const encoding = input.faceRegistered
        ? input.faceSignature || `BIO-IVK-${Date.now().toString(36).toUpperCase()}`
        : null;
      const candidateVecs =
        input.faceDescriptors && input.faceDescriptors.length > 0
          ? input.faceDescriptors
          : input.faceDescriptor
          ? [input.faceDescriptor]
          : [];
      if (encoding || candidateVecs.length > 0) {
        const dup = state.users.find((u) => {
          if (encoding && u.faceEncoding === encoding) return true;
          const storedVecs =
            u.faceDescriptors || (u.faceDescriptor ? [u.faceDescriptor] : []);
          return candidateVecs.some((cv) =>
            storedVecs.some((sv) => euclideanVecDist(cv, sv) < 0.44)
          );
        });
        if (dup) {
          throw new Error(
            `Wajah ini sudah terdaftar atas nama ${dup.name} (${dup.identifier}). Satu wajah hanya boleh untuk satu akun!`
          );
        }
      }
      const user: User = {
        id: `usr-${Date.now().toString(36)}`,
        schoolId: input.schoolId,
        role: input.role,
        name: input.name,
        identifier: input.identifier,
        password: input.password || "edukoto123",
        gender: input.gender || "LAKI_LAKI",
        className: input.className || null,
        faceRegistered: Boolean(input.faceRegistered),
        facePhotoUrl: input.facePhotoUrl || null,
        facePhotoLeft: input.facePhotoLeft || null,
        facePhotoRight: input.facePhotoRight || null,
        faceEncoding: encoding,
        faceDescriptor: candidateVecs[0] || null,
        faceDescriptors: candidateVecs.length > 0 ? candidateVecs : null,
        faceAngles: input.faceAngles ?? (input.faceRegistered ? 3 : 0),
      };
      state.users.push(user);
      await saveOfflineState(state);
      return user;
    }
  },

  async updateUser(
    id: string,
    patch: Partial<Pick<User, "name" | "identifier" | "gender" | "className">>
  ): Promise<User> {
    try {
      const data = await requestJson<{ user: User }>(`/api/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      return data.user;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = state.users.findIndex((u) => u.id === id);
      if (idx === -1) throw new Error("Pengguna tidak ditemukan");
      state.users[idx] = { ...state.users[idx], ...patch };
      await saveOfflineState(state);
      return state.users[idx];
    }
  },

  async deleteUser(id: string): Promise<boolean> {
    try {
      const data = await requestJson<{ deleted: boolean }>(`/api/users/${id}`, {
        method: "DELETE",
      });
      return data.deleted;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const before = state.users.length;
      state.users = state.users.filter((u) => u.id !== id);
      await saveOfflineState(state);
      return state.users.length < before;
    }
  },

  async registerFace(params: {
    studentId: string;
    photoFrontUrl?: string;
    photoLeftUrl?: string;
    photoRightUrl?: string;
    faceSignature?: string;
    faceDescriptor?: number[] | null;
    faceDescriptors?: number[][] | null;
    anglesCompleted: number;
  }): Promise<User> {
    try {
      const data = await requestJson<{ user: User }>(
        "/api/students/register-face",
        {
          method: "POST",
          body: JSON.stringify(params),
        }
      );
      return data.user;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const encoding =
        params.faceSignature ||
        `BIO-IVK-${params.studentId.slice(-5).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      const candidateVecs =
        params.faceDescriptors && params.faceDescriptors.length > 0
          ? params.faceDescriptors
          : params.faceDescriptor
          ? [params.faceDescriptor]
          : [];
      const dup = state.users.find((u) => {
        if (u.id === params.studentId) return false;
        if (u.faceEncoding === encoding) return true;
        const storedVecs =
          u.faceDescriptors || (u.faceDescriptor ? [u.faceDescriptor] : []);
        return candidateVecs.some((cv) =>
          storedVecs.some((sv) => euclideanVecDist(cv, sv) < 0.44)
        );
      });
      if (dup) {
        throw new Error(
          `Wajah ini sudah terdaftar atas nama ${dup.name} (${dup.identifier}). Satu wajah hanya boleh untuk satu akun!`
        );
      }
      const idx = state.users.findIndex((u) => u.id === params.studentId);
      if (idx === -1) throw new Error("Siswa tidak ditemukan");
      state.users[idx] = {
        ...state.users[idx],
        faceRegistered: true,
        facePhotoUrl: params.photoFrontUrl || state.users[idx].facePhotoUrl || null,
        facePhotoLeft: params.photoLeftUrl || null,
        facePhotoRight: params.photoRightUrl || null,
        faceEncoding: encoding,
        faceDescriptor: candidateVecs[0] || state.users[idx].faceDescriptor || null,
        faceDescriptors:
          candidateVecs.length > 0
            ? candidateVecs
            : state.users[idx].faceDescriptors || null,
        faceAngles: 3,
      };
      await saveOfflineState(state);
      return state.users[idx];
    }
  },

  // ---------- ATTENDANCE (4-SCENARIO AI + CRUD) ----------
  async listAttendance(
    schoolId: string,
    date?: string
  ): Promise<AttendanceRecord[]> {
    try {
      const q = `?schoolId=${encodeURIComponent(schoolId)}${
        date ? `&date=${encodeURIComponent(date)}` : ""
      }`;
      const data = await requestJson<{ attendances: AttendanceRecord[] }>(
        `/api/attendance${q}`
      );
      return data.attendances;
    } catch {
      const state = await getOfflineState();
      const targetDate = date || getTodayWibDate();
      return state.attendances.filter(
        (a) => a.schoolId === schoolId && a.date === targetDate
      );
    }
  },

  async scanAttendance(params: {
    schoolId: string;
    studentId?: string | null;
    detectedFaceOwnerId?: string | null;
    probeDescriptor?: number[] | null;
    mode: "MASUK" | "PULANG";
    gateLabel?: string;
    timeOverride?: string;
    statusOverride?: CheckInStatus;
    confidence?: number;
    isManual?: boolean;
  }): Promise<FaceScanResult> {
    try {
      return await requestJson<FaceScanResult>("/api/attendance/scan", {
        method: "POST",
        body: JSON.stringify(params),
      });
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const school = state.schools.find((s) => s.id === params.schoolId);
      if (!school) throw new Error("Sekolah tidak ditemukan");

      let resolvedOwnerId = params.detectedFaceOwnerId;
      if (!params.isManual && params.probeDescriptor && resolvedOwnerId === undefined) {
        let bestOwner: User | null = null;
        let bestDist = 0.45;
        for (const u of state.users) {
          if (u.schoolId === params.schoolId && u.faceRegistered && u.faceDescriptor) {
            const dist = euclideanVecDist(params.probeDescriptor, u.faceDescriptor);
            if (dist < bestDist) {
              bestDist = dist;
              bestOwner = u;
            }
          }
        }
        resolvedOwnerId = bestOwner ? bestOwner.id : null;
      }

      // Scenario 1: Unregistered face auto-scan
      if (!params.isManual && !params.studentId && !resolvedOwnerId) {
        return {
          outcome: "UNREGISTERED",
          attendance: null,
          speechText:
            "Wajah belum terdaftar, silakan daftarkan verifikasi wajah terlebih dahulu.",
        };
      }

      // Scenario 4: Anti-Proxy wrong person check
      if (
        !params.isManual &&
        params.studentId &&
        resolvedOwnerId !== undefined &&
        resolvedOwnerId !== params.studentId
      ) {
        const owner = resolvedOwnerId
          ? state.users.find((u) => u.id === resolvedOwnerId)
          : null;
        if (owner) {
          return {
            outcome: "WRONG_PERSON_KNOWN",
            attendance: null,
            matchedStudent: {
              id: owner.id,
              name: owner.name,
              gender: owner.gender,
              className: owner.className,
            },
            speechText: `Salah orang, tolong periksa identitas dengan benar. Ini adalah anak bernama ${owner.name}.`,
            speechGender: owner.gender,
          };
        }
        return {
          outcome: "WRONG_PERSON_UNKNOWN",
          attendance: null,
          speechText: "Salah orang, tolong periksa identitas dengan benar.",
        };
      }

      const targetId = resolvedOwnerId || params.studentId;
      const stu = state.users.find((u) => u.id === targetId);
      if (!stu || (!params.isManual && !stu.faceRegistered)) {
        return {
          outcome: "UNREGISTERED",
          attendance: null,
          speechText:
            "Wajah belum terdaftar, silakan daftarkan verifikasi wajah terlebih dahulu.",
        };
      }

      const date = getTodayWibDate();
      const scanTime = parseTimeToSec(
        params.timeOverride || getCurrentWibTimeSeconds()
      );
      const cutoff = parseTimeToSec(school.cutoffTime);
      const dismissal = parseTimeToSec(school.dismissalTime);
      const diffSec = scanTime.seconds - cutoff.seconds;
      const lateSeconds = diffSec > 0 ? diffSec : 0;
      const inStatus: CheckInStatus =
        params.statusOverride || (lateSeconds > 0 ? "TERLAMBAT" : "TEPAT_WAKTU");
      const outStatus: CheckOutStatus =
        scanTime.seconds >= dismissal.seconds
          ? "PULANG_SESUAI_JADWAL"
          : "PULANG_CEPAT";

      const idx = state.attendances.findIndex(
        (a) => a.studentId === stu.id && a.date === date
      );
      let record: AttendanceRecord;
      if (idx >= 0) {
        const cur = state.attendances[idx];
        record =
          params.mode === "MASUK"
            ? {
                ...cur,
                checkInTime: scanTime.formatted,
                checkInStatus: inStatus,
                lateSeconds,
                gateLabel: params.gateLabel || cur.gateLabel,
                updatedAt: new Date().toISOString(),
              }
            : {
                ...cur,
                checkOutTime: scanTime.formatted,
                checkOutStatus: outStatus,
                gateLabel: params.gateLabel || cur.gateLabel,
                updatedAt: new Date().toISOString(),
              };
        state.attendances[idx] = record;
      } else {
        record = {
          id: `att-${Date.now().toString(36)}`,
          schoolId: school.id,
          studentId: stu.id,
          studentName: stu.name,
          studentIdentifier: stu.identifier,
          studentGender: stu.gender,
          className: stu.className,
          date,
          checkInTime: params.mode === "MASUK" ? scanTime.formatted : null,
          checkInStatus: params.mode === "MASUK" ? inStatus : null,
          lateSeconds: params.mode === "MASUK" ? lateSeconds : 0,
          checkOutTime: params.mode === "PULANG" ? scanTime.formatted : null,
          checkOutStatus: params.mode === "PULANG" ? outStatus : "BELUM_PULANG",
          gateLabel: params.gateLabel || "Gerbang Utama",
          confidence: 99.1,
          livenessPassed: true,
          updatedAt: new Date().toISOString(),
        };
        state.attendances.unshift(record);
      }
      await saveOfflineState(state);

      if (params.mode === "PULANG") {
        return {
          outcome: "CHECKOUT",
          attendance: record,
          matchedStudent: {
            id: stu.id,
            name: stu.name,
            gender: stu.gender,
            className: stu.className,
          },
          speechText: `Terima kasih, ${stu.name}. Absen pulang tercatat, hati-hati di jalan.`,
          speechGender: stu.gender,
        };
      }
      if (inStatus === "TERLAMBAT") {
        return {
          outcome: "LATE",
          attendance: record,
          matchedStudent: {
            id: stu.id,
            name: stu.name,
            gender: stu.gender,
            className: stu.className,
          },
          speechText: "Tolong, besok jangan terlambat lagi nak.",
          speechGender: stu.gender,
          lateSeconds,
        };
      }
      return {
        outcome: "ON_TIME",
        attendance: record,
        matchedStudent: {
          id: stu.id,
          name: stu.name,
          gender: stu.gender,
          className: stu.className,
        },
        speechText: `Selamat datang, ${stu.name}.`,
        speechGender: stu.gender,
        lateSeconds: 0,
      };
    }
  },

  async updateAttendance(
    id: string,
    patch: Partial<
      Pick<
        AttendanceRecord,
        "checkInTime" | "checkInStatus" | "checkOutTime" | "checkOutStatus" | "gateLabel"
      >
    >
  ): Promise<AttendanceRecord> {
    try {
      const data = await requestJson<{ attendance: AttendanceRecord }>(
        `/api/attendance/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      return data.attendance;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = state.attendances.findIndex((a) => a.id === id);
      if (idx === -1) throw new Error("Data absensi tidak ditemukan");
      state.attendances[idx] = { ...state.attendances[idx], ...patch };
      await saveOfflineState(state);
      return state.attendances[idx];
    }
  },

  async deleteAttendance(id: string): Promise<boolean> {
    try {
      const data = await requestJson<{ deleted: boolean }>(
        `/api/attendance/${id}`,
        { method: "DELETE" }
      );
      return data.deleted;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      state.attendances = state.attendances.filter((a) => a.id !== id);
      await saveOfflineState(state);
      return true;
    }
  },

  // ---------- SYSTEM OTA VERSION ----------
  async getSystemVersion(): Promise<SystemRelease> {
    try {
      const data = await requestJson<{ release: SystemRelease }>(
        "/api/system/version"
      );
      return data.release;
    } catch {
      const state = await getOfflineState();
      return state.releases[0] || buildSeedSystemRelease();
    }
  },

  async publishSystemVersion(input: {
    version: string;
    releaseNotes: string;
    forceUpdate?: boolean;
  }): Promise<SystemRelease> {
    try {
      const data = await requestJson<{ release: SystemRelease }>(
        "/api/system/version",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.release;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const release: SystemRelease = {
        id: `rel-${Date.now().toString(36)}`,
        version: input.version,
        channel: "production",
        releaseNotes: input.releaseNotes,
        forceUpdate: Boolean(input.forceUpdate),
        publishedBy: "Dafa Novran Hasjrullah",
        publishedAt: new Date().toISOString(),
      };
      state.releases.unshift(release);
      await saveOfflineState(state);
      return release;
    }
  },

  // ---------- E-LEARNING ----------
  async listCourses(schoolId: string): Promise<Course[]> {
    try {
      const data = await requestJson<{ courses: Course[] }>(
        `/api/elearning/courses?schoolId=${encodeURIComponent(schoolId)}`
      );
      return data.courses;
    } catch {
      const state = await getOfflineState();
      return state.courses.filter((c) => c.schoolId === schoolId);
    }
  },

  async createCourse(input: {
    schoolId: string;
    teacherId: string;
    teacherName?: string;
    title: string;
    subject: string;
    className: string;
    description: string;
  }): Promise<Course> {
    try {
      const data = await requestJson<{ course: Course }>(
        "/api/elearning/courses",
        { method: "POST", body: JSON.stringify(input) }
      );
      return data.course;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const course: Course = {
        ...input,
        id: `crs-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString(),
        materials: [],
        assignments: [],
      };
      state.courses.unshift(course);
      await saveOfflineState(state);
      return course;
    }
  },

  async addMaterial(input: {
    courseId: string;
    title: string;
    content: string;
    videoUrl?: string;
    docUrl?: string;
  }) {
    try {
      const data = await requestJson<{ material: Course["materials"][number] }>(
        "/api/elearning/materials",
        { method: "POST", body: JSON.stringify(input) }
      );
      return data.material;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const c = state.courses.find((x) => x.id === input.courseId);
      if (!c) throw new Error("Kelas tidak ditemukan");
      const mat = {
        id: `mat-${Date.now().toString(36)}`,
        ...input,
        createdAt: new Date().toISOString(),
      };
      c.materials.unshift(mat);
      await saveOfflineState(state);
      return mat;
    }
  },

  async addAssignment(input: {
    courseId: string;
    title: string;
    description: string;
    dueDate: string;
    maxScore?: number;
  }) {
    try {
      const data = await requestJson<{
        assignment: Course["assignments"][number];
      }>("/api/elearning/assignments", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return data.assignment;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const c = state.courses.find((x) => x.id === input.courseId);
      if (!c) throw new Error("Kelas tidak ditemukan");
      const asg = {
        id: `asg-${Date.now().toString(36)}`,
        courseId: input.courseId,
        title: input.title,
        description: input.description,
        dueDate: input.dueDate,
        maxScore: input.maxScore ?? 100,
        createdAt: new Date().toISOString(),
        submissions: [],
      };
      c.assignments.unshift(asg);
      await saveOfflineState(state);
      return asg;
    }
  },

  async submitAssignment(input: {
    assignmentId: string;
    studentId: string;
    studentName?: string;
    studentClassName?: string | null;
    answerText: string;
    attachmentUrl?: string;
    photoUrl?: string;
  }): Promise<Submission> {
    try {
      const data = await requestJson<{ submission: Submission }>(
        "/api/elearning/submissions",
        { method: "POST", body: JSON.stringify(input) }
      );
      return data.submission;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const sub: Submission = {
        id: `sub-${Date.now().toString(36)}`,
        ...input,
        score: null,
        feedback: null,
        submittedAt: new Date().toISOString(),
        gradedAt: null,
      };
      for (const c of state.courses) {
        const asg = c.assignments.find((a) => a.id === input.assignmentId);
        if (asg) {
          asg.submissions.unshift(sub);
          break;
        }
      }
      await saveOfflineState(state);
      return sub;
    }
  },

  async gradeSubmission(
    submissionId: string,
    score: number,
    feedback: string
  ): Promise<Submission> {
    try {
      const data = await requestJson<{ submission: Submission }>(
        `/api/elearning/submissions/${submissionId}`,
        { method: "PATCH", body: JSON.stringify({ score, feedback }) }
      );
      return data.submission;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      for (const c of state.courses) {
        for (const a of c.assignments) {
          const idx = a.submissions.findIndex((s) => s.id === submissionId);
          if (idx >= 0) {
            a.submissions[idx] = {
              ...a.submissions[idx],
              score,
              feedback,
              gradedAt: new Date().toISOString(),
            };
            await saveOfflineState(state);
            return a.submissions[idx];
          }
        }
      }
      throw new Error("Tugas tidak ditemukan");
    }
  },

  // ---------- DAILY LOGS ----------
  async listDailyLogs(
    schoolId: string,
    date?: string,
    studentId?: string
  ): Promise<DailyLogEntry[]> {
    try {
      const q = `?schoolId=${encodeURIComponent(schoolId)}${
        date ? `&date=${encodeURIComponent(date)}` : ""
      }${studentId ? `&studentId=${encodeURIComponent(studentId)}` : ""}`;
      const data = await requestJson<{ logs: DailyLogEntry[] }>(
        `/api/daily-logs${q}`
      );
      return data.logs;
    } catch {
      const state = await getOfflineState();
      const targetDate = date || getTodayWibDate();
      const students = state.users.filter(
        (u) =>
          u.schoolId === schoolId &&
          u.role === "STUDENT" &&
          (!studentId || u.id === studentId)
      );
      return students.map((stu) => {
        const log = state.dailyLogs.find(
          (l) => l.studentId === stu.id && l.date === targetDate
        );
        const att =
          state.attendances.find(
            (a) => a.studentId === stu.id && a.date === targetDate
          ) ?? null;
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
            "Siswa mengikuti pembelajaran sesuai jadwal sekolah.",
          authorName: log?.authorName || "Wali Kelas",
          attendance: att,
          learningActivities: [],
          updatedAt: log?.updatedAt || new Date().toISOString(),
        };
      });
    }
  },

  async upsertDailyLog(input: {
    schoolId: string;
    studentId: string;
    attitude: AttitudeLevel;
    teacherNote: string;
    authorName: string;
  }): Promise<DailyLogEntry> {
    try {
      const data = await requestJson<{ log: DailyLogEntry }>("/api/daily-logs", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return data.log;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const date = getTodayWibDate();
      const stu = state.users.find((u) => u.id === input.studentId);
      const entry: DailyLogEntry = {
        id: `log-${input.studentId}-${date}`,
        schoolId: input.schoolId,
        studentId: input.studentId,
        studentName: stu?.name || "Siswa",
        className: stu?.className || null,
        date,
        attitude: input.attitude,
        teacherNote: input.teacherNote,
        authorName: input.authorName,
        updatedAt: new Date().toISOString(),
      };
      const idx = state.dailyLogs.findIndex(
        (l) => l.studentId === input.studentId && l.date === date
      );
      if (idx >= 0) state.dailyLogs[idx] = entry;
      else state.dailyLogs.unshift(entry);
      await saveOfflineState(state);
      return entry;
    }
  },

  // ---------- BULLYING SAFE-SCHOOL ----------
  async listBullyingReports(schoolId: string): Promise<BullyingReport[]> {
    try {
      const data = await requestJson<{ reports: BullyingReport[] }>(
        `/api/bullying?schoolId=${encodeURIComponent(schoolId)}`
      );
      return data.reports;
    } catch {
      const state = await getOfflineState();
      return state.bullyingReports.filter((r) => r.schoolId === schoolId);
    }
  },

  async createBullyingReport(input: {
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
    try {
      const data = await requestJson<{ report: BullyingReport }>(
        "/api/bullying",
        { method: "POST", body: JSON.stringify(input) }
      );
      return data.report;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const report: BullyingReport = {
        id: `rep-${Date.now().toString(36)}`,
        trackingCode: `SAFE-IVK-${Math.floor(1000 + Math.random() * 9000)}`,
        schoolId: input.schoolId,
        reporterId: input.isAnonymous ? null : input.reporterId || null,
        reporterName: input.isAnonymous
          ? "Pelapor Anonim (Dilindungi)"
          : input.reporterName || "Siswa",
        isAnonymous: input.isAnonymous,
        category: input.category,
        location: input.location,
        urgency: input.urgency,
        chronology: input.chronology,
        evidenceUrl: input.evidenceUrl || null,
        status: "DITERIMA",
        bkNotes: null,
        publicReply: "Laporan Anda telah diterima secara rahasia oleh Guru BK.",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      state.bullyingReports.unshift(report);
      await saveOfflineState(state);
      return report;
    }
  },

  async updateBullyingReport(
    id: string,
    patch: { status?: ReportStatus; bkNotes?: string; publicReply?: string }
  ): Promise<BullyingReport> {
    try {
      const data = await requestJson<{ report: BullyingReport }>(
        `/api/bullying/${id}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      );
      return data.report;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const idx = state.bullyingReports.findIndex((r) => r.id === id);
      if (idx === -1) throw new Error("Laporan tidak ditemukan");
      state.bullyingReports[idx] = {
        ...state.bullyingReports[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await saveOfflineState(state);
      return state.bullyingReports[idx];
    }
  },

  async trackBullyingReport(code: string) {
    try {
      const data = await requestJson<{
        report: Pick<
          BullyingReport,
          | "trackingCode"
          | "category"
          | "urgency"
          | "status"
          | "publicReply"
          | "createdAt"
          | "updatedAt"
        >;
      }>(`/api/bullying/track?code=${encodeURIComponent(code)}`);
      return data.report;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const found = state.bullyingReports.find(
        (r) => r.trackingCode.toUpperCase() === code.trim().toUpperCase()
      );
      if (!found) throw new Error("Kode pelacakan tidak ditemukan");
      return found;
    }
  },

  async chatEduBot(params: {
    message: string;
    mode: "belajar" | "konseling";
    schoolName: string;
    schoolLevel: string;
    history?: ChatMessage[];
  }): Promise<{ reply: string; provider: "gemini" | "local" }> {
    try {
      return await requestJson<{ reply: string; provider: "gemini" | "local" }>(
        "/api/ai/chat",
        { method: "POST", body: JSON.stringify(params) }
      );
    } catch {
      return {
        provider: "local",
        reply:
          params.mode === "konseling"
            ? "Terima kasih sudah berani bercerita ke EduBot IV Koto. Kamu tidak sendirian — keamananmu adalah prioritas utama. Gunakan tombol merah 'Lapor Perundungan' dengan Mode Anonim Penuh agar Tim Guru BK segera mendampingimu."
            : "Halo! Mari kita pecahkan soal ini langkah demi langkah bersama EduBot IV Koto. Coba tuliskan bagian mana yang sudah kamu pahami, nanti kita bahas perlahan sampai tuntas!",
      };
    }
  },

  getCsvExportUrl(schoolId: string): string {
    const base = resolveApiBase();
    return `${base}/api/reports/export?schoolId=${encodeURIComponent(
      schoolId
    )}&format=csv`;
  },

  // ---------- RUANG CHAT & DISKUSI (WHATSAPP + GOOGLE CLASSROOM) ----------
  async listChatRooms(params: {
    schoolId: string;
    userId: string;
    role: UserRole;
    className?: string | null;
  }): Promise<ChatRoom[]> {
    try {
      const q = `?schoolId=${encodeURIComponent(
        params.schoolId
      )}&userId=${encodeURIComponent(params.userId)}&role=${encodeURIComponent(
        params.role
      )}${
        params.className
          ? `&className=${encodeURIComponent(params.className)}`
          : ""
      }`;
      const data = await requestJson<{ rooms: ChatRoom[] }>(
        `/api/chat/rooms${q}`
      );
      return data.rooms;
    } catch {
      const state = await getOfflineState();
      const rooms = state.chatRooms || [];
      if (rooms.length === 0) {
        const sch = state.schools.find((s) => s.id === params.schoolId);
        const defaultRooms: ChatRoom[] = [
          {
            id: `room-forum-${params.schoolId}`,
            schoolId: params.schoolId,
            type: "SCHOOL_FORUM",
            name: `Forum Umum ${sch?.shortName || "Sekolah"}`,
            description: "Pengumuman resmi sekolah & agenda kegiatan",
            unreadCount: 0,
            updatedAt: new Date().toISOString(),
          },
          {
            id: `room-class-${params.schoolId}`,
            schoolId: params.schoolId,
            type: "CLASS_GROUP",
            name: params.className
              ? `Grup Kelas ${params.className}`
              : `Forum Belajar ${sch?.shortName || "Sekolah"}`,
            description: "Diskusi materi & tugas sekolah",
            className: params.className || "Umum",
            unreadCount: 0,
            updatedAt: new Date().toISOString(),
          },
        ];
        state.chatRooms = defaultRooms;
        await saveOfflineState(state);
        return defaultRooms;
      }
      return rooms;
    }
  },

  async createOrOpenChatRoom(input: {
    schoolId?: string | null;
    type: ChatRoomType;
    name?: string;
    description?: string;
    className?: string;
    createdById?: string;
    dmParticipantA?: string;
    dmParticipantB?: string;
  }): Promise<ChatRoom> {
    try {
      const data = await requestJson<{ room: ChatRoom }>("/api/chat/rooms", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return data.room;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const rooms = state.chatRooms || [];
      const created: ChatRoom = {
        id: `room-${Date.now().toString(36)}`,
        schoolId: input.schoolId ?? null,
        type: input.type,
        name: input.name || "Grup Diskusi",
        description: input.description || "",
        className: input.className || null,
        dmParticipantA: input.dmParticipantA || null,
        dmParticipantB: input.dmParticipantB || null,
        unreadCount: 0,
        updatedAt: new Date().toISOString(),
      };
      state.chatRooms = [created, ...rooms];
      await saveOfflineState(state);
      return created;
    }
  },

  async listChatMessages(
    roomId: string,
    viewerId?: string
  ): Promise<RoomChatMessage[]> {
    try {
      const q = `?roomId=${encodeURIComponent(roomId)}${
        viewerId ? `&viewerId=${encodeURIComponent(viewerId)}` : ""
      }`;
      const data = await requestJson<{ messages: RoomChatMessage[] }>(
        `/api/chat/messages${q}`
      );
      return data.messages;
    } catch {
      const state = await getOfflineState();
      return (state.chatMessages || []).filter((m) => m.roomId === roomId);
    }
  },

  async sendChatMessage(input: {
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
    try {
      const data = await requestJson<{ message: RoomChatMessage }>(
        "/api/chat/messages",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.message;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const msg: RoomChatMessage = {
        id: `msg-${Date.now().toString(36)}`,
        roomId: input.roomId,
        schoolId: input.schoolId ?? null,
        senderId: input.senderId,
        senderName: input.senderName,
        senderRole: input.senderRole,
        content: input.content,
        attachmentUrl: input.attachmentUrl || null,
        attachmentName: input.attachmentName || null,
        replyToId: input.replyToId || null,
        replyToSender: input.replyToSender || null,
        replyToPreview: input.replyToPreview || null,
        isPinned: false,
        readBy: [input.senderId],
        createdAt: new Date().toISOString(),
      };
      state.chatMessages = [...(state.chatMessages || []), msg];
      await saveOfflineState(state);
      return msg;
    }
  },

  async togglePinChatMessage(id: string): Promise<RoomChatMessage> {
    const data = await requestJson<{ message: RoomChatMessage }>(
      `/api/chat/messages/${id}`,
      { method: "PATCH" }
    );
    return data.message;
  },

  async deleteChatMessage(id: string): Promise<boolean> {
    try {
      const data = await requestJson<{ deleted: boolean }>(
        `/api/chat/messages/${id}`,
        { method: "DELETE" }
      );
      return data.deleted;
    } catch {
      const state = await getOfflineState();
      state.chatMessages = (state.chatMessages || []).filter((m) => m.id !== id);
      await saveOfflineState(state);
      return true;
    }
  },

  async listChatDirectory(schoolId: string): Promise<User[]> {
    try {
      const data = await requestJson<{ users: User[] }>(
        `/api/chat/directory?schoolId=${encodeURIComponent(schoolId)}`
      );
      return data.users;
    } catch {
      const state = await getOfflineState();
      return state.users.filter(
        (u) => u.schoolId === schoolId || u.role === "SUPER_ADMIN"
      );
    }
  },

  // ---------- EDUMET VIDEO CONFERENCE (GOOGLE MEET / ZOOM MANDIRI) ----------
  async listMeetingRooms(schoolId: string, code?: string): Promise<MeetingRoom[]> {
    try {
      const q = `?schoolId=${encodeURIComponent(schoolId)}${
        code ? `&code=${encodeURIComponent(code)}` : ""
      }`;
      const data = await requestJson<{ meetings: MeetingRoom[] }>(
        `/api/meetings${q}`
      );
      return data.meetings;
    } catch {
      const state = await getOfflineState();
      return (state.meetingRooms || []).filter((m) =>
        code
          ? m.code.toUpperCase() === code.trim().toUpperCase()
          : m.schoolId === schoolId || m.targetAudience === "LINTAS_NAGARI"
      );
    }
  },

  async createMeetingRoom(input: {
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
    try {
      const data = await requestJson<{ meeting: MeetingRoom }>(
        "/api/meetings",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      return data.meeting;
    } catch (e) {
      if ((e as Error).message !== "OFFLINE_FALLBACK") throw e;
      const state = await getOfflineState();
      const nowIso = new Date().toISOString();
      const room: MeetingRoom = {
        id: `meet-${Date.now().toString(36)}`,
        schoolId: input.schoolId,
        code: `IVK-MEET-${Math.floor(100 + Math.random() * 900)}`,
        title: input.title,
        description: input.description || null,
        targetAudience: input.targetAudience,
        targetClass: input.targetClass || null,
        hostId: input.hostId,
        hostName: input.hostName,
        status: input.status || "LIVE",
        scheduledAt: input.scheduledAt || null,
        startedAt: nowIso,
        endedAt: null,
        createdAt: nowIso,
        participants: [],
      };
      state.meetingRooms = [room, ...(state.meetingRooms || [])];
      await saveOfflineState(state);
      return room;
    }
  },

  async meetingAction(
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
    try {
      const data = await requestJson<{ meeting: MeetingRoom }>(
        `/api/meetings/${roomId}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
      return data.meeting;
    } catch {
      return null;
    }
  },

  async deleteMeetingRoom(roomId: string): Promise<boolean> {
    try {
      const data = await requestJson<{ deleted: boolean }>(
        `/api/meetings/${roomId}`,
        { method: "DELETE" }
      );
      return data.deleted;
    } catch {
      const state = await getOfflineState();
      state.meetingRooms = (state.meetingRooms || []).filter(
        (m) => m.id !== roomId
      );
      await saveOfflineState(state);
      return true;
    }
  },
};
