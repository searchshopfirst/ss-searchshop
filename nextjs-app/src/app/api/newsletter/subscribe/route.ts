import { NextResponse } from "next/server";

// Newsletter subscription - stub implementation
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, vertical, preferences } = body;

    if (!email) {
      return NextResponse.json({ error: "email is required" }, { status: 400 });
    }

    console.log("Newsletter subscription:", { email, vertical });

    return NextResponse.json({
      success: true,
      email,
      vertical: vertical || "all",
      preferences: preferences || {},
      subscribedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Newsletter subscribe error:", error);
    return NextResponse.json({ error: "Failed to subscribe" }, { status: 500 });
  }
}
