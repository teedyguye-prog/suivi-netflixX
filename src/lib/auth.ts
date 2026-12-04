import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { db, users } from "@/db";
import { eq } from "drizzle-orm";

const ACCESS_COOKIE_NAME = "nbm_access";
const ACCESS_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export function getConfiguredAccessPassword(): string {
  return (process.env.ACCESS_PASSWORD ?? "").trim();
}

export function isAccessPasswordEnabled(): boolean {
  return getConfiguredAccessPassword().length > 0;
}

function getSigningSecret(): string {
  const pwd = getConfiguredAccessPassword();
  const base =
    process.env.AUTH_SECRET ||
    process.env.DATABASE_URL ||
    process.env.NETLIFY_DATABASE_URL ||
    process.env.POSTGRES_URL ||
    "netflix-business-manager-local";
  return crypto
    .createHash("sha256")
    .update(`nbm-access::${base}::${pwd}`)
    .digest("hex");
}

function sha256(val: string): Buffer {
  return crypto.createHash("sha256").update(val, "utf8").digest();
}

export function verifyAccessPassword(input: string): boolean {
  const expected = getConfiguredAccessPassword();
  if (!expected) return true;
  return crypto.timingSafeEqual(sha256(input.trim()), sha256(expected));
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function createAccessToken(): string {
  const payload = {
    v: 1,
    exp: Math.floor(Date.now() / 1000) + ACCESS_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifyAccessToken(token: string): boolean {
  try {
    const [encodedPayload, sig] = token.split(".");
    if (!encodedPayload || !sig) return false;

    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(encodedPayload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as { exp?: number };

    return Boolean(payload.exp && payload.exp >= Math.floor(Date.now() / 1000));
  } catch {
    return false;
  }
}

async function isHttpsRequest(): Promise<boolean> {
  try {
    const h = await headers();
    const proto = (h.get("x-forwarded-proto") || "").toLowerCase();
    const origin = (h.get("origin") || "").toLowerCase();
    const referer = (h.get("referer") || "").toLowerCase();
    const host = (h.get("host") || "").toLowerCase();

    if (
      proto.includes("https") ||
      origin.startsWith("https://") ||
      referer.startsWith("https://")
    ) {
      return true;
    }
    if (
      host &&
      !host.startsWith("127.0.0.1") &&
      !host.startsWith("localhost") &&
      !host.startsWith("[::1]")
    ) {
      return true;
    }
  } catch {
    // ignore
  }
  return process.env.FORCE_HTTPS === "true";
}

export async function setSessionCookie(): Promise<string> {
  const token = createAccessToken();
  const cookieStore = await cookies();
  const isHttps = await isHttpsRequest();

  cookieStore.set(ACCESS_COOKIE_NAME, token, {
    httpOnly: true,
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    ...(isHttps ? { partitioned: true } : {}),
  });

  return token;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const isHttps = await isHttpsRequest();
  cookieStore.set(ACCESS_COOKIE_NAME, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
    ...(isHttps ? { partitioned: true } : {}),
  });
}

async function extractAccessToken(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
    if (cookieToken) return cookieToken;
  } catch {
    // ignore
  }

  try {
    const h = await headers();
    const authHeader = h.get("authorization") || "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) return token;
    }
  } catch {
    // ignore
  }

  return null;
}

export async function isAuthorizedRequest(): Promise<boolean> {
  if (!isAccessPasswordEnabled()) {
    return true;
  }
  const token = await extractAccessToken();
  if (!token) return false;
  return verifyAccessToken(token);
}

export async function getSessionUser() {
  const authorized = await isAuthorizedRequest();
  if (!authorized) return null;

  try {
    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        isDefaultPassword: users.isDefaultPassword,
      })
      .from(users)
      .where(eq(users.username, "admin"))
      .limit(1);

    return (
      user ?? {
        id: 1,
        username: "admin",
        displayName: "Gérant Dakar",
        isDefaultPassword: false,
      }
    );
  } catch {
    return {
      id: 1,
      username: "admin",
      displayName: "Gérant Dakar",
      isDefaultPassword: false,
    };
  }
}

export async function requireApiAuth() {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: Response.json({ error: "Non autorisé" }, { status: 401 }),
    };
  }
  return { user, errorResponse: null };
}
