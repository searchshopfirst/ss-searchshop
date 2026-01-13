import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

// Quick links management - stub implementation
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
      link: {
        id,
        title: "Quick Link",
        url: "/",
        message: "Quick links feature pending implementation"
      }
    });
  } catch (error) {
    console.error("Get quick link error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function PATCH(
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
      link: { id, ...body },
      message: "Quick links feature pending implementation"
    });
  } catch (error) {
    console.error("Update quick link error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete quick link error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
