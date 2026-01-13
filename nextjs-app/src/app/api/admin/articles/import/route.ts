import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { importArticles, parseExcelFile } from "@/lib/services/article-import";
import path from "path";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      generateRatings = true,
      uploadImages = true,
      matchVehicles = true,
      dryRun = false,
      limit,
    } = body;

    // Path to the Excel file (in attached_assets)
    const filePath = path.resolve(process.cwd(), "../attached_assets/articles_1767378617550.xlsx");

    console.log(`[Article Import] Starting import from ${filePath}`);
    console.log(`[Article Import] Options: generateRatings=${generateRatings}, uploadImages=${uploadImages}, matchVehicles=${matchVehicles}, dryRun=${dryRun}, limit=${limit}`);

    const result = await importArticles(filePath, {
      generateRatings,
      uploadImages,
      matchVehicles,
      dryRun,
      limit,
    });

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error: any) {
    console.error("[Article Import] Error:", error);
    return NextResponse.json(
      { error: error.message || "Import failed" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Preview mode - parse the Excel and return summary
    const filePath = path.resolve(process.cwd(), "../attached_assets/articles_1767378617550.xlsx");
    
    const articles = parseExcelFile(filePath);
    
    // Count by status
    const statusCounts: Record<string, number> = {};
    const verticalCounts: Record<string, number> = {};
    const typeCounts: Record<string, number> = {};
    let withMake = 0;
    let withModel = 0;
    let withYear = 0;
    
    for (const article of articles) {
      const status = article.status || "Unknown";
      statusCounts[status] = (statusCounts[status] || 0) + 1;
      
      const vertical = article.shop_name || "Unknown";
      verticalCounts[vertical] = (verticalCounts[vertical] || 0) + 1;
      
      const type = article.article_type || "Unknown";
      typeCounts[type] = (typeCounts[type] || 0) + 1;
      
      if (article.make && article.make !== "NULL") withMake++;
      if (article.model && article.model !== "NULL") withModel++;
      if (article.year && article.year !== "NULL") withYear++;
    }
    
    return NextResponse.json({
      total: articles.length,
      statusCounts,
      verticalCounts,
      typeCounts,
      vehicleData: {
        withMake,
        withModel,
        withYear,
      },
      sampleTitles: articles.slice(0, 5).map(a => a.title),
    });
  } catch (error: any) {
    console.error("[Article Import] Preview error:", error);
    return NextResponse.json(
      { error: error.message || "Preview failed" },
      { status: 500 }
    );
  }
}
