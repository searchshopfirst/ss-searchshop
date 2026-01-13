import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    return NextResponse.json({
      success: true,
      manufacturerId: parseInt(id),
      status: "approved",
      approvedAt: new Date().toISOString(),
      approvedBy: session.user.email
    });
  } catch (error) {
    console.error("Approve content error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
