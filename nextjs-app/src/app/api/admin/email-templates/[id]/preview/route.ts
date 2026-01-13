import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

// Email template preview - stub implementation
export async function GET(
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
      templateId: parseInt(id),
      html: "<html><body><h1>Email Preview</h1><p>Email template feature pending implementation</p></body></html>",
      text: "Email Preview - Feature pending implementation"
    });
  } catch (error) {
    console.error("Email template preview error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
