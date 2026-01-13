import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoSettings } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { url, content } = body;

    const issues = [];
    let score = 100;

    if (content && content.length < 300) {
      issues.push({ type: "warning", message: "Content is too short", field: "content" });
      score -= 15;
    }

    if (!content?.includes("<h1")) {
      issues.push({ type: "warning", message: "Missing H1 heading", field: "structure" });
      score -= 10;
    }

    if (content && !content.includes("alt=")) {
      issues.push({ type: "info", message: "Consider adding alt text to images", field: "images" });
      score -= 5;
    }

    return NextResponse.json({
      analysis: {
        score: Math.max(0, score),
        issues,
        recommendations: [
          "Add more keywords to the title",
          "Improve meta description length (150-160 chars)",
          "Add alt text to all images"
        ],
        keywords: {
          found: ["vehicle", "search", "marketplace"],
          suggested: ["buy", "sell", "best deals"]
        }
      }
    });
  } catch (error) {
    console.error("Analyze content error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
