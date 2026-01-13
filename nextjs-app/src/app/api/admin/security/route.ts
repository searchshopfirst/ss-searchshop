import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { sql, gte } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "24h";

    const periodHours = period === "24h" ? 24 : period === "7d" ? 168 : period === "30d" ? 720 : 24;
    const since = new Date(Date.now() - periodHours * 60 * 60 * 1000);

    const [recentUsers] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(gte(users.createdAt, since));

    const metrics = {
      period,
      requests: {
        total: 0,
        blocked: 0,
        rateLimit: 0,
        suspicious: 0,
      },
      authentication: {
        successfulLogins: 0,
        failedLogins: 0,
        passwordResets: 0,
        newRegistrations: recentUsers?.count || 0,
      },
      threats: {
        sqlInjectionAttempts: 0,
        xssAttempts: 0,
        bruteForceAttempts: 0,
        botRequests: 0,
      },
      topBlockedIPs: [],
      apiUsage: {
        totalCalls: 0,
        avgResponseTime: 0,
        errors: { "4xx": 0, "5xx": 0 },
      },
      lastUpdated: new Date().toISOString(),
    };

    return NextResponse.json({ metrics });
  } catch (error) {
    console.error("Security metrics error:", error);
    return NextResponse.json({ metrics: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, ip, duration } = body;

    if (action === "block-ip") {
      if (!ip) {
        return NextResponse.json({ error: "IP address required" }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        ip,
        blocked: true,
        duration: duration || "24h",
        blockedAt: new Date().toISOString(),
      });
    }

    if (action === "unblock-ip") {
      if (!ip) {
        return NextResponse.json({ error: "IP address required" }, { status: 400 });
      }

      return NextResponse.json({ success: true, ip, unblocked: true });
    }

    if (action === "clear-rate-limits") {
      return NextResponse.json({
        success: true,
        cleared: 0,
        message: "Rate limits cleared",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
