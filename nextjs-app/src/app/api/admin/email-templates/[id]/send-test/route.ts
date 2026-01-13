import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

// Email template test send - stub implementation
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
    const body = await request.json();

    return NextResponse.json({
      success: true,
      templateId: parseInt(id),
      sentTo: body.email || session.user.email,
      sentAt: new Date().toISOString(),
      message: "Test email feature pending implementation"
    });
  } catch (error) {
    console.error("Send test email error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
