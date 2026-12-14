import crypto from "node:crypto";
import type { UserRole } from "@/types";

const TOKEN_SECRET =
  process.env.EDUKOTO_SESSION_SECRET ||
  "edukoto-iv-koto-agam-ugm-2027-enterprise-hmac-key";

const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 7;

interface AttemptBucket {
  count: number;
  resetAt: number;
}

const globalForSec = globalThis as unknown as {
  __edukotoLoginLimits?: Map<string, AttemptBucket>;
};

function getRateMap(): Map<string, AttemptBucket> {
  if (!globalForSec.__edukotoLoginLimits) {
    globalForSec.__edukotoLoginLimits = new Map();
  }
  return globalForSec.__edukotoLoginLimits;
}

/**
 * Cryptographic scrypt password hashing with random 16-byte salt.
 */
export function hashPassword(plainPassword: string): string {
  if (plainPassword.startsWith("scrypt$")) {
    return plainPassword;
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time password verification supporting scrypt hashes (and legacy plaintext migration).
 */
export function verifyPassword(plainPassword: string, stored: string): boolean {
  if (!stored) return false;
  if (stored.startsWith("scrypt$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    const derived = crypto.scryptSync(plainPassword, salt, 64);
    const expected = Buffer.from(hashHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Fallback constant-time comparison for unmigrated seed entries
  const a = Buffer.from(plainPassword);
  const b = Buffer.from(stored);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Sanitizes text against XSS tags, null bytes, and excessive lengths.
 */
export function sanitizeInput(value: unknown, maxLength = 2000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\0/g, "")
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLength);
}

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

export function noStoreJson(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: NO_STORE_HEADERS,
  });
}

/**
 * Sanitizes URL / Base64 Data URI safely (allows http, https, data:image/*, data:video/*).
 * Rejects local device paths (file://, content://, blob:) so cross-device DB sync stays intact.
 */
export function sanitizeMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("data:video/")
  ) {
    return trimmed;
  }
  return null;
}

export function isLocalDeviceUri(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim().toLowerCase();
  return (
    trimmed.startsWith("file://") ||
    trimmed.startsWith("content://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("ph://") ||
    trimmed.startsWith("assets-library://")
  );
}

/**
 * Brute-force login rate limiter.
 */
export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const map = getRateMap();
  const now = Date.now();
  const bucket = map.get(key);
  if (!bucket || now > bucket.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (bucket.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string): void {
  const map = getRateMap();
  const now = Date.now();
  const bucket = map.get(key);
  if (!bucket || now > bucket.resetAt) {
    map.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    bucket.count += 1;
  }
}

export function clearLoginAttempts(key: string): void {
  getRateMap().delete(key);
}

export interface SessionPayload {
  userId: string;
  role: UserRole;
  schoolId: string;
  name: string;
  exp: number;
}

/**
 * Creates an HMAC-SHA256 signed session token (JWT-like compact format).
 */
export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const body: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: Request): SessionPayload | null {
  const authHeader = req.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return verifySessionToken(authHeader.slice(7).trim());
  }
  return null;
}

/**
 * RBAC check: Super Admin can manage all schools; School Admin only within own schoolId.
 */
export function canManageSchool(
  session: SessionPayload | null,
  targetSchoolId: string
): boolean {
  if (!session) return false;
  if (session.role === "SUPER_ADMIN") return true;
  if (session.role === "ADMIN" && session.schoolId === targetSchoolId) {
    return true;
  }
  return false;
}

/**
 * Normalizes a HH:MM or HH:MM:SS string into HH:MM:SS and converts to total seconds from midnight.
 */
export function normalizeTimeToSeconds(timeStr: string): {
  formatted: string;
  seconds: number;
} {
  const clean = (timeStr || "07:30:00").trim();
  const parts = clean.split(":").map((p) => Number.parseInt(p, 10) || 0);
  const h = Math.min(23, Math.max(0, parts[0] ?? 0));
  const m = Math.min(59, Math.max(0, parts[1] ?? 0));
  const s = Math.min(59, Math.max(0, parts[2] ?? 0));
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    formatted: `${pad(h)}:${pad(m)}:${pad(s)}`,
    seconds: h * 3600 + m * 60 + s,
  };
}

/**
 * Deterministic biometric signature hash for 1 Face = 1 Account anti-duplication check.
 */
export function computeFaceSignature(rawDescriptor: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(rawDescriptor.trim())
    .digest("hex")
    .slice(0, 24)
    .toUpperCase();
  return `BIO-IVK-${hash}`;
}

export const FACE_ATTENDANCE_THRESHOLD = 0.56;
export const FACE_DUPLICATE_THRESHOLD = 0.44;

/**
 * Computes Euclidean distance between two numeric face descriptors (e.g. 128-dim float vectors).
 */
export function computeEuclideanDistance(
  a?: number[] | null,
  b?: number[] | null
): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) {
    return Number.POSITIVE_INFINITY;
  }
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = (a[i] || 0) - (b[i] || 0);
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Parses multi-angle face descriptors (`number[][]`, e.g. [vecDepan, vecKiri, vecKanan])
 * while seamlessly supporting legacy single-vector `number[]` payloads.
 */
export function parseFaceDescriptors(
  raw?: string | number[] | number[][] | null
): number[][] | null {
  if (!raw) return null;
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(value) || value.length === 0) return null;

  // Multi-vector format: number[][]
  if (Array.isArray(value[0])) {
    const list: number[][] = [];
    for (const row of value) {
      if (!Array.isArray(row)) continue;
      const nums = row.map((n) => Number(n)).filter((n) => Number.isFinite(n));
      if (nums.length >= 16) list.push(nums);
    }
    return list.length > 0 ? list : null;
  }

  // Legacy single-vector format: number[]
  const single = value.map((n) => Number(n)).filter((n) => Number.isFinite(n));
  return single.length >= 16 ? [single] : null;
}

export function parseFaceDescriptor(
  raw?: string | number[] | number[][] | null
): number[] | null {
  const multi = parseFaceDescriptors(raw);
  return multi && multi.length > 0 ? multi[0] : null;
}

/**
 * Shortest Euclidean distance from a live probe vector to a student's multi-angle vectors
 * (bestDistance = Math.min(dDepan, dKiri, dKanan)).
 */
export function computeMinDescriptorDistance(
  probe?: number[] | null,
  storedVectors?: number[][] | null
): number {
  if (!probe || !storedVectors || storedVectors.length === 0) {
    return Number.POSITIVE_INFINITY;
  }
  let best = Number.POSITIVE_INFINITY;
  for (const vec of storedVectors) {
    const d = computeEuclideanDistance(probe, vec);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Minimum pairwise Euclidean distance between two sets of multi-angle descriptors
 * (used for 1-Face = 1-Account anti-duplication across 3 registered angles).
 */
export function computeMinMatrixDistance(
  candidateVectors?: number[][] | null,
  storedVectors?: number[][] | null
): number {
  if (
    !candidateVectors ||
    !storedVectors ||
    candidateVectors.length === 0 ||
    storedVectors.length === 0
  ) {
    return Number.POSITIVE_INFINITY;
  }
  let best = Number.POSITIVE_INFINITY;
  for (const c of candidateVectors) {
    const d = computeMinDescriptorDistance(c, storedVectors);
    if (d < best) best = d;
  }
  return best;
}
