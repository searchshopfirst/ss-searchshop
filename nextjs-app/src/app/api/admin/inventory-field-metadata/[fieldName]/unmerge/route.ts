import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ fieldName: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { fieldName } = await params;

    return NextResponse.json({
      success: true,
      fieldName,
      unmerged: true
    });
  } catch (error) {
    console.error("Unmerge field error:", error);
    return NextResponse.json({ error: "Failed to unmerge" }, { status: 500 });
  }
}
