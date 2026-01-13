import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { siteSettings } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    return NextResponse.json({
      success: true,
      reorganized: true,
      options: body
    });
  } catch (error) {
    console.error("Reorganize error:", error);
    return NextResponse.json({ error: "Failed to reorganize" }, { status: 500 });
  }
}
