import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { routing } from "@/lib/i18n/routing";

const intl = createIntlMiddleware(routing);
const SESSION_COOKIE = "dd_session";

function stripLocale(pathname: string): string {
  for (const l of routing.locales) {
    if (pathname === `/${l}`) return "/";
    if (pathname.startsWith(`/${l}/`)) return pathname.slice(l.length + 1);
  }
  return pathname;
}

async function hasValidSession(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.AUTH_SECRET;
  if (!token || !secret) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

/**
 * Optimistic gate only (signature check, no DB): unauthenticated visitors are redirected to /login.
 * Real authorization happens server-side in every page, action and route handler (requireOwnerId).
 */
export default async function proxy(req: NextRequest) {
  const path = stripLocale(req.nextUrl.pathname);
  const isPublic = path === "/login" || path === "/offline";
  if (!isPublic && !(await hasValidSession(req))) {
    const locale = routing.locales.find((l) => req.nextUrl.pathname.startsWith(`/${l}/`) || req.nextUrl.pathname === `/${l}`);
    const url = req.nextUrl.clone();
    url.pathname = locale && locale !== routing.defaultLocale ? `/${locale}/login` : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return intl(req);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
