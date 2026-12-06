import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getAuthSecret } from "./lib/auth-secret";

const SESSION_COOKIE_NAME = "chi_session";

function getRoleHome(role: string): string {
  if (role === "ADMIN") return "/admin";
  if (role === "DOCTOR") return "/doctor";
  return "/student";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public auth routes, static assets, and Next internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/cron/") ||
    // Avatars are non-sensitive profile images and must stay reachable by the
    // Next.js image optimizer, which performs cookie-less internal requests.
    pathname.startsWith("/uploads/avatars/") ||
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  let role = "";
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    role = typeof payload.role === "string" ? payload.role : "";
  } catch {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Session expired" }, { status: 401 });
    }
    const res = NextResponse.redirect(new URL("/login", request.url));
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  if (!role) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Route every uploaded file through the authorization-aware download handler.
  // Without this, files under /public/uploads would be readable by anyone who
  // knows the path (student submissions, graded work, etc.).
  if (pathname.startsWith("/uploads/")) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = "/api/files/download";
    rewriteUrl.search = "";
    rewriteUrl.searchParams.set("path", pathname);
    return NextResponse.rewrite(rewriteUrl);
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }

  if (pathname.startsWith("/student") && role !== "STUDENT") {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }
  if (pathname.startsWith("/doctor") && role !== "DOCTOR") {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }
  if (pathname.startsWith("/admin") && role !== "ADMIN") {
    return NextResponse.redirect(new URL(getRoleHome(role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
