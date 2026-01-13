import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({
      settings: {
        titleWeight: 0.3,
        makeWeight: 0.2,
        modelWeight: 0.2,
        yearWeight: 0.15,
        priceWeight: 0.15,
        minSimilarityScore: 0.7,
        maxSimilarVehicles: 10,
      },
    });
  } catch (error) {
    console.error("Get similarity settings error:", error);
    return NextResponse.json({ settings: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({ settings: body, success: true });
  } catch (error) {
    console.error("Update similarity settings error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
