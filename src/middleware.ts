import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow root path, sign-in, Next.js internal static assets, and files with extensions (e.g., favicon.ico)
  const isPublicPath =
    pathname === "/" ||
    pathname === "/sign-in" ||
    pathname.startsWith("/_next") ||
    pathname.includes(".");

  if (isPublicPath) {
    return NextResponse.next();
  }

  // SECURITY NOTE: This is a UX gate, not an authentication boundary.
  // The __convexAuth cookie is an opaque encrypted token issued by
  // @convex-dev/auth. Full cryptographic validation requires the Convex
  // server secret and happens on every API call. This check simply
  // redirects unauthenticated-looking requests to sign-in for a smoother
  // experience. Any attempt to bypass this is stopped by Convex auth.
  const authCookie = request.cookies.get("__convexAuth");
  if (!authCookie || authCookie.value.length < 10) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
