import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { dealers: dealerData } = body;

    if (!dealerData || !Array.isArray(dealerData)) {
      return NextResponse.json({ error: "dealers array required" }, { status: 400 });
    }

    const imported = await db
      .insert(dealers)
      .values(dealerData.map((d: any) => ({
        name: d.name,
        slug: d.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
        address: d.address,
        city: d.city,
        state: d.state,
        zipcode: d.zipcode,
        phone: d.phone,
        email: d.email,
        website: d.website,
      })))
      .onConflictDoNothing()
      .returning();

    return NextResponse.json({
      success: true,
      imported: imported.length,
      importedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Bulk import error:", error);
    return NextResponse.json({ error: "Failed to import" }, { status: 500 });
  }
}
