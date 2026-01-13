import { NextResponse } from "next/server";

// Newsletter unsubscription - stub implementation
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, token } = body;

    if (!email && !token) {
      return NextResponse.json({ error: "email or token is required" }, { status: 400 });
    }

    console.log("Newsletter unsubscription:", { email, token });

    return NextResponse.json({
      success: true,
      email,
      unsubscribedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Newsletter unsubscribe error:", error);
    return NextResponse.json({ error: "Failed to unsubscribe" }, { status: 500 });
  }
}
