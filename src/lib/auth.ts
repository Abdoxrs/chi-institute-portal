import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { getAuthSecret } from "./auth-secret";
import type { UserRole } from "./validation";

export const SESSION_COOKIE_NAME = "chi_session";

export interface SessionPayload {
  sub: string;
  role: UserRole;
  academicId: string;
  sessionVersion: number;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    role: payload.role,
    academicId: payload.academicId,
    sessionVersion: payload.sessionVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      !payload.sub ||
      typeof payload.role !== "string" ||
      typeof payload.academicId !== "string" ||
      typeof payload.sessionVersion !== "number" ||
      !Number.isInteger(payload.sessionVersion)
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role as UserRole,
      academicId: payload.academicId,
      sessionVersion: payload.sessionVersion,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getCurrentUser() {
  const session = await getSessionPayload();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      academicId: true,
      email: true,
      role: true,
      name: true,
      phone: true,
      avatarUrl: true,
      bio: true,
      sessionVersion: true,
      studentProfile: true,
      doctorProfile: true,
    },
  });

  if (!user || user.sessionVersion !== session.sessionVersion) return null;
  return user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireRole(allowedRoles: UserRole[]) {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role as UserRole)) {
    const home =
      user.role === "ADMIN" ? "/admin" : user.role === "DOCTOR" ? "/doctor" : "/student";
    redirect(home);
  }
  return user;
}

/**
 * Student-only guard that also guarantees the academic profile exists.
 * Prevents non-null assertions from crashing pages for malformed accounts.
 */
export async function requireStudentProfile() {
  const user = await requireRole(["STUDENT"]);
  if (!user.studentProfile) {
    redirect("/profile");
  }
  return { user, profile: user.studentProfile };
}
