import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const templates = [
      { id: "1", name: "Lead Notification", type: "transactional" },
      { id: "2", name: "Welcome Email", type: "transactional" },
      { id: "3", name: "Weekly Newsletter", type: "marketing" },
    ];
    return NextResponse.json({ templates });
  } catch (error) {
    console.error("Get email templates error:", error);
    return NextResponse.json({ templates: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({ template: { id: Date.now().toString(), ...body } }, { status: 201 });
  } catch (error) {
    console.error("Create email template error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
