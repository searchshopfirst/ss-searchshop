import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }

    const messages: any[] = [];

    return NextResponse.json({ sessionId, messages });
  } catch (error) {
    console.error("Chat history error:", error);
    return NextResponse.json({ sessionId: "", messages: [] });
  }
}
