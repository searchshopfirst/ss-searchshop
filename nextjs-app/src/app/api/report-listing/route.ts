import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { contactSubmissions } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vehicleId, reason, details, email } = body;

    if (!vehicleId || !reason) {
      return NextResponse.json({ error: "vehicleId and reason are required" }, { status: 400 });
    }

    const [report] = await db.insert(contactSubmissions).values({
      email: email || null,
      subject: `Report: ${reason}`,
      message: `Vehicle ID: ${vehicleId}\nReason: ${reason}\n${details || ""}`,
      status: "new"
    }).returning();

    return NextResponse.json({
      success: true,
      reportId: report?.id || Date.now(),
      vehicleId,
      reason,
      status: "submitted",
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Report listing error:", error);
    return NextResponse.json({ error: "Failed to submit report" }, { status: 500 });
  }
}
