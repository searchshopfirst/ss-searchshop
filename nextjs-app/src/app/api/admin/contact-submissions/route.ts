import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { contactSubmissions } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as "new" | "read" | "responded" | "archived" | null;

    const conditions = status ? eq(contactSubmissions.status, status) : undefined;

    const submissions = await db
      .select()
      .from(contactSubmissions)
      .where(conditions)
      .orderBy(desc(contactSubmissions.createdAt))
      .limit(100);

    return NextResponse.json({ submissions });
  } catch (error) {
    console.error("Get contact submissions error:", error);
    return NextResponse.json({ submissions: [] });
  }
}
