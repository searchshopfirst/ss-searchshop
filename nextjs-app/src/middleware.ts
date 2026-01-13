import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { jwtVerify } from "jose";

// Validate NEXTAUTH_SECRET is set - required for JWT verification
const secretValue = process.env.NEXTAUTH_SECRET;
if (!secretValue && process.env.NODE_ENV === 'production') {
  throw new Error('NEXTAUTH_SECRET environment variable is required in production');
}
const SECRET = new TextEncoder().encode(
  secretValue || 'dev-only-secret-not-for-production'
);

async function getCustomToken(request: NextRequest) {
  const sessionCookie = request.cookies.get("app-session")?.value;
  if (!sessionCookie) return null;
  
  try {
    const { payload } = await jwtVerify(sessionCookie, SECRET);
    return {
      id: payload.id as string,
      email: payload.email as string,
      name: payload.name as string,
      role: payload.role as string,
      dealerId: payload.dealerId as string | null,
    };
  } catch {
    return null;
  }
}

const protectedRoutes = ["/dashboard", "/account", "/seller-dashboard"];
const adminRoutes: string[] = ["/admin"];

// Simple in-memory rate limiting
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX = 100; // 100 requests per window
const AUTH_RATE_LIMIT_MAX = 10; // 10 auth requests per window

function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIP = request.headers.get('x-real-ip');
  return forwarded?.split(',')[0] || realIP || 'unknown';
}

function checkRateLimit(ip: string, isAuthRoute: boolean): boolean {
  const now = Date.now();
  const key = `${ip}:${isAuthRoute ? 'auth' : 'api'}`;
  const limit = isAuthRoute ? AUTH_RATE_LIMIT_MAX : RATE_LIMIT_MAX;
  
  const record = rateLimitMap.get(key);
  
  if (!record || now > record.resetTime) {
    rateLimitMap.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return false;
  }
  
  record.count++;
  return record.count > limit;
}

// Cache control settings based on path
function getCacheHeaders(pathname: string, method: string): Record<string, string> {
  if (method !== 'GET') {
    return { 'Cache-Control': 'no-store, no-cache, must-revalidate' };
  }
  
  if (pathname.startsWith('/api/auth/') || pathname.startsWith('/api/admin/')) {
    return { 'Cache-Control': 'no-store, no-cache, must-revalidate' };
  }
  
  const longCachePaths = ['/api/verticals', '/api/manufacturers', '/api/auto-types', '/api/rv-types', 
    '/api/boat-types', '/api/cycle-types', '/api/atv-types', '/api/snowmobile-types', '/api/filterable-attributes'];
  if (longCachePaths.some(p => pathname.startsWith(p))) {
    return { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' };
  }
  
  if (pathname === '/api/vehicles' || pathname.startsWith('/api/filter-counts')) {
    return { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' };
  }
  
  if (pathname.match(/^\/api\/vehicles\/[a-f0-9-]+/)) {
    return { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' };
  }
  
  if (pathname.startsWith('/api/')) {
    return { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60' };
  }
  
  return {};
}

export async function middleware(request: NextRequest) {
  const { pathname, method } = { pathname: request.nextUrl.pathname, method: request.method };
  
  // Skip static assets
  if (pathname.includes('.') || pathname === '/health' || pathname.startsWith('/_next')) {
    return NextResponse.next();
  }
  
  // Rate limiting for API routes (production only)
  if (process.env.NODE_ENV === 'production' && pathname.startsWith('/api/')) {
    const ip = getClientIP(request);
    const isAuthRoute = pathname.startsWith('/api/auth/');
    
    if (checkRateLimit(ip, isAuthRoute)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }
  }
  
  // Auth protection for protected routes
  const isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route));
  const isAdminRoute = adminRoutes.some((route) => pathname.startsWith(route));
  
  if (isProtectedRoute || isAdminRoute) {
    // Try custom token first, then fall back to NextAuth
    let token = await getCustomToken(request);
    if (!token) {
      token = await getToken({ req: request }) as any;
    }
    
    if (isProtectedRoute && !token) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    
    if (isAdminRoute && token?.role !== "admin") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }
  
  // Create response with cache and security headers
  const response = NextResponse.next();
  const cacheHeaders = getCacheHeaders(pathname, method);
  
  for (const [key, value] of Object.entries(cacheHeaders)) {
    response.headers.set(key, value);
  }
  
  // Security headers
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
};
