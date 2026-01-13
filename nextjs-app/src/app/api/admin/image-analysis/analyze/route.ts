import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { analyzeImageWithAI, analyzeAndSortImages } from "@/lib/services/image-analysis";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { imageUrl, imageUrls } = body;

    if (imageUrls && Array.isArray(imageUrls)) {
      const analyses: { url: string; analysis: any }[] = [];
      
      for (const url of imageUrls.slice(0, 10)) {
        try {
          const result = await analyzeImageWithAI(url);
          if (result) {
            analyses.push({ url, analysis: result });
          }
        } catch (err) {
          console.error(`Failed to analyze ${url}:`, err);
        }
      }

      analyses.sort((a, b) => (b.analysis?.score || 0) - (a.analysis?.score || 0));
      const sortedUrls = analyses.map(a => a.url);

      return NextResponse.json({
        success: true,
        analyses,
        sortedUrls,
        primaryImage: sortedUrls[0] || null,
      });
    }

    if (imageUrl) {
      const result = await analyzeImageWithAI(imageUrl);
      return NextResponse.json({
        success: true,
        analysis: result,
      });
    }

    return NextResponse.json(
      { error: "Provide imageUrl or imageUrls" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Image analysis error:", error);
    return NextResponse.json(
      { error: "Failed to analyze image" },
      { status: 500 }
    );
  }
}
