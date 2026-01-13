import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { feedConfigs, feedMappings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { parse } from "csv-parse/sync";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; columnName: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, columnName } = await params;

    const [feed] = await db
      .select()
      .from(feedConfigs)
      .where(eq(feedConfigs.id, id))
      .limit(1);

    if (!feed) {
      return NextResponse.json({ error: "Feed not found" }, { status: 404 });
    }

    let csvContent = "";
    if (feed.feedType === "manual_upload" && feed.connectionConfig) {
      try {
        const config = JSON.parse(feed.connectionConfig);
        if (config.filePath) {
          const fs = await import("fs/promises");
          csvContent = await fs.readFile(config.filePath, "utf-8");
        }
      } catch (e) {
        console.error("Failed to read manual upload file:", e);
      }
    } else if ((feed.feedType === "csv" || feed.feedType === "ftp") && feed.connectionConfig) {
      // For URL/FTP feeds, we should ideally fetch the current content
      // But for a quick fix, if we have recent content cached or if we fetch it now
      try {
        const url = feed.connectionConfig;
        if (url.startsWith("http")) {
          const response = await fetch(url);
          if (response.ok) {
            csvContent = await response.text();
          }
        }
      } catch (e) {
        console.error("Failed to fetch feed content:", e);
      }
    }

    if (!csvContent) {
      return NextResponse.json({ error: "No feed content available to analyze" }, { status: 400 });
    }

    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true
    });

    const valueCounts: Record<string, number> = {};
    records.forEach((record: any) => {
      const val = String(record[columnName] || "").trim();
      if (val) {
        valueCounts[val] = (valueCounts[val] || 0) + 1;
      }
    });

    const uniqueValues = Object.entries(valueCounts)
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
      .slice(0, 100);

    return NextResponse.json({
      feedId: id,
      columnName,
      uniqueValues,
      uniqueCount: Object.keys(valueCounts).length,
      totalRecords: records.length
    });
  } catch (error: any) {
    console.error("Column values error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch column values" }, { status: 500 });
  }
}
