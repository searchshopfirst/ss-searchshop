import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { contactSubmissions } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, message, email, url } = body;

    if (!type || !message) {
      return NextResponse.json({ error: "type and message are required" }, { status: 400 });
    }

    const [feedback] = await db.insert(contactSubmissions).values({
      email: email || null,
      subject: `Feedback: ${type}`,
      message: `${message}\n\nURL: ${url || "N/A"}`,
      status: "new"
    }).returning();

    return NextResponse.json({
      success: true,
      feedbackId: feedback?.id || Date.now(),
      type,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Feedback error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
