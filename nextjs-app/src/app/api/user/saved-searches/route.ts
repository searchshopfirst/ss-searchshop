import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { savedSearches } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id;

    const searches = await db
      .select()
      .from(savedSearches)
      .where(eq(savedSearches.userId, userId))
      .orderBy(desc(savedSearches.createdAt));

    // Parse searchCriteria JSON and extract vertical from it
    const parsedSearches = searches.map((search) => {
      const criteria = JSON.parse(search.searchCriteria);
      return {
        ...search,
        searchCriteria: criteria,
        vertical: criteria.vertical || "rv",
        notifyEmail: search.notificationEnabled,
      };
    });

    return NextResponse.json({ savedSearches: parsedSearches });
  } catch (error) {
    console.error("Get saved searches error:", error);
    return NextResponse.json(
      { error: "Failed to fetch saved searches" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id;
    const { name, vertical, searchCriteria, notifyEmail, notifyFrequency } = await request.json();

    if (!name || !searchCriteria) {
      return NextResponse.json(
        { error: "Name and search criteria are required" },
        { status: 400 }
      );
    }

    // Include vertical in searchCriteria
    const fullCriteria = { ...searchCriteria, vertical: vertical || "rv" };

    const result = await db
      .insert(savedSearches)
      .values({
        userId,
        name,
        searchCriteria: JSON.stringify(fullCriteria),
        notificationEnabled: notifyEmail || false,
        notificationFrequency: notifyFrequency || "daily",
      })
      .returning({ id: savedSearches.id });

    return NextResponse.json({ message: "Search saved", id: result[0].id });
  } catch (error) {
    console.error("Save search error:", error);
    return NextResponse.json(
      { error: "Failed to save search" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id;
    const { searchId } = await request.json();

    if (!searchId) {
      return NextResponse.json(
        { error: "Search ID is required" },
        { status: 400 }
      );
    }

    await db
      .delete(savedSearches)
      .where(eq(savedSearches.id, searchId));

    return NextResponse.json({ message: "Search deleted" });
  } catch (error) {
    console.error("Delete saved search error:", error);
    return NextResponse.json(
      { error: "Failed to delete search" },
      { status: 500 }
    );
  }
}
