import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { searchQueries } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ searches: [] });
    }

    const searches = await db
      .select()
      .from(searchQueries)
      .where(eq(searchQueries.userId, session.user.id))
      .orderBy(desc(searchQueries.createdAt))
      .limit(10);

    return NextResponse.json({ 
      searches: searches.map(s => ({
        id: s.id,
        searchQuery: s.query,
        vertical: s.vertical || 'rv',
        resultCount: s.resultCount || 0,
        searchedAt: s.createdAt
      }))
    });
  } catch (error) {
    console.error("Recent searches error:", error);
    return NextResponse.json({ searches: [] });
  }
}
