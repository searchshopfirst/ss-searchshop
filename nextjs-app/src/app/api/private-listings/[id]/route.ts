import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [listing] = await db
      .select()
      .from(privateSellerListings)
      .where(eq(privateSellerListings.id, parseInt(id)))
      .limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ listing });
  } catch (error) {
    console.error("Get private listing error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    
    const [listing] = await db
      .select()
      .from(privateSellerListings)
      .where(eq(privateSellerListings.id, parseInt(id)))
      .limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const isAdmin = session.user.role === "admin";
    const isOwner = listing.userId === session.user.id;
    
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [updated] = await db
      .update(privateSellerListings)
      .set(body)
      .where(eq(privateSellerListings.id, parseInt(id)))
      .returning();

    return NextResponse.json({ listing: updated });
  } catch (error) {
    console.error("Update private listing error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [listing] = await db
      .select()
      .from(privateSellerListings)
      .where(eq(privateSellerListings.id, parseInt(id)))
      .limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const isAdmin = session.user.role === "admin";
    const isOwner = listing.userId === session.user.id;
    
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await db.delete(privateSellerListings).where(eq(privateSellerListings.id, parseInt(id)));

    return NextResponse.json({ success: true, id: parseInt(id) });
  } catch (error) {
    console.error("Delete private listing error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
