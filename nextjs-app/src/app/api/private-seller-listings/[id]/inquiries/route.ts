import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { listingInquiries } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const inquiries = await db.select().from(listingInquiries).where(eq(listingInquiries.listingId, parseInt(id))).orderBy(desc(listingInquiries.createdAt));

    return NextResponse.json({ inquiries });
  } catch (error) {
    console.error("Get inquiries error:", error);
    return NextResponse.json({ inquiries: [] });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, email, phone, message } = body;

    if (!email || !message) {
      return NextResponse.json({ error: "Email and message required" }, { status: 400 });
    }

    const [inquiry] = await db.insert(listingInquiries).values({
      listingId: parseInt(id),
      name: name || null,
      email,
      phone: phone || null,
      message
    }).returning();

    return NextResponse.json({ inquiry }, { status: 201 });
  } catch (error) {
    console.error("Create inquiry error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
