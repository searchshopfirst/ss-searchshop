import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { checkScraperAPIHealth } from "@/lib/services/scraper-api-service";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const health = await checkScraperAPIHealth();
    return NextResponse.json(health);
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      { isHealthy: false, error: "Health check failed" },
      { status: 500 }
    );
  }
}
