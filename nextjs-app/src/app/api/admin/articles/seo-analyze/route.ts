import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { generateText } from "@/lib/services/ai";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

interface KeywordDensity {
  keyword: string;
  count: number;
  density: number;
  inTitle: boolean;
  inDescription: boolean;
  inH1: boolean;
  status: "optimal" | "low" | "high";
}

interface CompetitorData {
  avgWordCount: number;
  avgHeadings: number;
  avgImages: number;
  avgKeywordDensity: number;
  topKeywords: string[];
}

interface SEOAnalysisResult {
  overallScore: number;
  titleScore: number;
  descriptionScore: number;
  contentScore: number;
  keywordScore: number;
  readabilityScore: number;
  aiDetectionRisk: "low" | "medium" | "high";
  issues: { type: "error" | "warning" | "info"; message: string }[];
  recommendations: string[];
  keywordSuggestions: string[];
  titleSuggestion?: string;
  descriptionSuggestion?: string;
  keywordDensity?: KeywordDensity[];
  competitorAnalysis?: CompetitorData;
  wordCount?: number;
  headingCount?: number;
  imageCount?: number;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function countWords(text: string): number {
  return stripHtml(text).split(/\s+/).filter(w => w.length > 0).length;
}

function countHeadings(content: string): number {
  const matches = content.match(/<h[1-6][^>]*>/gi) || [];
  return matches.length;
}

function countImages(content: string): number {
  const matches = content.match(/<img[^>]*>/gi) || [];
  return matches.length;
}

function analyzeKeywordDensity(
  content: string,
  title: string,
  description: string | null,
  targetKeyword?: string
): KeywordDensity[] {
  const plainContent = stripHtml(content).toLowerCase();
  const words = plainContent.split(/\s+/).filter(w => w.length > 0);
  const totalWords = words.length;
  
  const h1Match = content.match(/<h1[^>]*>(.*?)<\/h1>/i);
  const h1Content = h1Match ? stripHtml(h1Match[1]).toLowerCase() : "";
  
  const results: KeywordDensity[] = [];
  
  const wordFreq: Record<string, number> = {};
  const bigramFreq: Record<string, number> = {};
  
  for (let i = 0; i < words.length; i++) {
    const word = words[i].replace(/[^a-z]/g, '');
    if (word.length > 3) {
      wordFreq[word] = (wordFreq[word] || 0) + 1;
    }
    if (i < words.length - 1) {
      const bigram = `${words[i]} ${words[i + 1]}`.replace(/[^a-z ]/g, '');
      if (bigram.split(' ').every(w => w.length > 2)) {
        bigramFreq[bigram] = (bigramFreq[bigram] || 0) + 1;
      }
    }
  }
  
  if (targetKeyword) {
    const kw = targetKeyword.toLowerCase();
    const regex = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const matches = plainContent.match(regex) || [];
    const count = matches.length;
    const density = totalWords > 0 ? (count / totalWords) * 100 : 0;
    
    results.push({
      keyword: targetKeyword,
      count,
      density,
      inTitle: title.toLowerCase().includes(kw),
      inDescription: (description || "").toLowerCase().includes(kw),
      inH1: h1Content.includes(kw),
      status: density >= 1 && density <= 2.5 ? "optimal" : density < 1 ? "low" : "high"
    });
  }
  
  const topBigrams = Object.entries(bigramFreq)
    .filter(([_, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  
  for (const [bigram, count] of topBigrams) {
    const density = totalWords > 0 ? (count / totalWords) * 100 : 0;
    results.push({
      keyword: bigram,
      count,
      density,
      inTitle: title.toLowerCase().includes(bigram),
      inDescription: (description || "").toLowerCase().includes(bigram),
      inH1: h1Content.includes(bigram),
      status: density >= 0.5 && density <= 2 ? "optimal" : density < 0.5 ? "low" : "high"
    });
  }
  
  return results;
}

async function getCompetitorAnalysis(category: string, vertical: string): Promise<CompetitorData> {
  const similarArticles = await db
    .select({
      content: articles.content,
    })
    .from(articles)
    .where(eq(articles.category, category))
    .limit(10);
  
  if (similarArticles.length === 0) {
    return {
      avgWordCount: 1200,
      avgHeadings: 6,
      avgImages: 3,
      avgKeywordDensity: 1.5,
      topKeywords: []
    };
  }
  
  let totalWords = 0;
  let totalHeadings = 0;
  let totalImages = 0;
  const allWords: Record<string, number> = {};
  
  for (const article of similarArticles) {
    const content = article.content || "";
    totalWords += countWords(content);
    totalHeadings += countHeadings(content);
    totalImages += countImages(content);
    
    const words = stripHtml(content).toLowerCase().split(/\s+/);
    for (const word of words) {
      const clean = word.replace(/[^a-z]/g, '');
      if (clean.length > 4) {
        allWords[clean] = (allWords[clean] || 0) + 1;
      }
    }
  }
  
  const count = similarArticles.length;
  const topKeywords = Object.entries(allWords)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);
  
  return {
    avgWordCount: Math.round(totalWords / count),
    avgHeadings: Math.round(totalHeadings / count),
    avgImages: Math.round(totalImages / count),
    avgKeywordDensity: 1.5,
    topKeywords
  };
}

async function getCategoryBenchmarks(category: string) {
  const categoryArticles = await db
    .select({
      id: articles.id,
      title: articles.title,
      content: articles.content,
    })
    .from(articles)
    .where(eq(articles.category, category))
    .limit(20);
  
  if (categoryArticles.length === 0) {
    return null;
  }
  
  const scores = categoryArticles.map(a => {
    const wordCount = countWords(a.content || "");
    const headings = countHeadings(a.content || "");
    let score = 50;
    if (wordCount >= 800) score += 20;
    if (wordCount >= 1500) score += 10;
    if (headings >= 3) score += 10;
    if (headings >= 6) score += 10;
    return { title: a.title, score: Math.min(score, 100) };
  });
  
  const avgScore = Math.round(scores.reduce((sum, s) => sum + s.score, 0) / scores.length);
  const topPerformers = scores.sort((a, b) => b.score - a.score).slice(0, 3);
  
  return {
    category,
    avgScore,
    articleCount: categoryArticles.length,
    topPerformers
  };
}

function calculateBasicMetrics(article: {
  title: string;
  description: string | null;
  content: string;
}): Partial<SEOAnalysisResult> {
  const issues: SEOAnalysisResult["issues"] = [];
  let titleScore = 100;
  let descriptionScore = 100;

  const titleLength = article.title.length;
  if (titleLength < 30) {
    titleScore -= 30;
    issues.push({ type: "warning", message: `Title is too short (${titleLength} chars). Aim for 50-60 characters.` });
  } else if (titleLength > 60) {
    titleScore -= 20;
    issues.push({ type: "warning", message: `Title is too long (${titleLength} chars). Keep under 60 characters for best display in search results.` });
  }

  const descLength = article.description?.length || 0;
  if (descLength < 50) {
    descriptionScore -= 40;
    issues.push({ type: "error", message: `Meta description is too short (${descLength} chars). Aim for 150-160 characters.` });
  } else if (descLength > 160) {
    descriptionScore -= 15;
    issues.push({ type: "warning", message: `Meta description is too long (${descLength} chars). Keep under 160 characters.` });
  } else if (descLength < 120) {
    descriptionScore -= 10;
    issues.push({ type: "info", message: `Meta description could be longer (${descLength} chars). Consider expanding to 150-160 characters.` });
  }

  const wordCount = countWords(article.content);
  if (wordCount < 500) {
    issues.push({ type: "error", message: `Content is thin (${wordCount} words). Aim for at least 800-1000 words for better SEO.` });
  } else if (wordCount < 800) {
    issues.push({ type: "warning", message: `Content could be expanded (${wordCount} words). 1000+ words typically rank better.` });
  }

  const headingCount = countHeadings(article.content);
  if (headingCount < 2) {
    issues.push({ type: "warning", message: "Add more headings (H2, H3) to structure your content for better readability." });
  }

  return { titleScore, descriptionScore, issues, wordCount, headingCount };
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { articleId, targetKeyword } = await request.json();

    if (!articleId) {
      return NextResponse.json({ error: "Article ID required" }, { status: 400 });
    }

    const [article] = await db
      .select()
      .from(articles)
      .where(eq(articles.id, articleId))
      .limit(1);

    if (!article) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const basicMetrics = calculateBasicMetrics({
      title: article.title,
      description: article.description,
      content: article.content,
    });

    const keywordDensity = analyzeKeywordDensity(
      article.content,
      article.title,
      article.description,
      targetKeyword
    );

    const [competitorAnalysis, categoryBenchmark] = await Promise.all([
      getCompetitorAnalysis(article.category || "", article.vertical || ""),
      getCategoryBenchmarks(article.category || "")
    ]);

    const prompt = `You are an SEO expert. Analyze this article for SEO effectiveness and AI detection risk.

ARTICLE TITLE: ${article.title}
CATEGORY: ${article.category}
VERTICAL: ${article.vertical}
TARGET KEYWORD: ${targetKeyword || "Not specified"}
DESCRIPTION: ${article.description || "No description provided"}
WORD COUNT: ${basicMetrics.wordCount}
CONTENT (first 3000 chars): ${article.content.substring(0, 3000)}

Analyze and respond with ONLY a valid JSON object (no markdown, no explanations):
{
  "contentScore": <number 0-100>,
  "keywordScore": <number 0-100>,
  "readabilityScore": <number 0-100>,
  "aiDetectionRisk": "<low|medium|high>",
  "primaryKeyword": "<detected primary keyword>",
  "keywordSuggestions": ["<keyword1>", "<keyword2>", "<keyword3>", "<keyword4>", "<keyword5>"],
  "recommendations": [
    "<specific actionable recommendation 1>",
    "<specific actionable recommendation 2>",
    "<specific actionable recommendation 3>",
    "<specific actionable recommendation 4>"
  ],
  "aiPatternIssues": [
    "<specific AI-like pattern found, if any>"
  ],
  "titleSuggestion": "<improved title if current is suboptimal, or null>",
  "descriptionSuggestion": "<improved meta description if current is suboptimal, or null>"
}

Consider:
1. Keyword density and placement (in title, headings, intro, conclusion)
2. Content structure, flow, and comprehensiveness
3. AI detection patterns: repetitive phrases, generic language, lack of specific examples, unnatural transitions, overuse of transitional words
4. Readability: sentence variety, paragraph length, vocabulary diversity, active voice usage
5. Missing opportunities for internal linking, calls-to-action, or expert quotes
6. How well the content would compete with top-ranking articles in the ${article.category} category`;

    let aiAnalysis: any = {};
    try {
      const response = await generateText(prompt, "gemini", { maxTokens: 1500 });
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        aiAnalysis = JSON.parse(jsonMatch[0]);
      }
    } catch (error) {
      console.error("AI analysis failed:", error);
      aiAnalysis = {
        contentScore: 70,
        keywordScore: 60,
        readabilityScore: 70,
        aiDetectionRisk: "medium",
        recommendations: ["AI analysis temporarily unavailable. Basic checks completed."],
        keywordSuggestions: [],
      };
    }

    const issues = [...(basicMetrics.issues || [])];
    
    if (aiAnalysis.aiPatternIssues?.length > 0) {
      aiAnalysis.aiPatternIssues.forEach((pattern: string) => {
        issues.push({ type: "warning", message: `AI Pattern: ${pattern}` });
      });
    }

    if (aiAnalysis.aiDetectionRisk === "high") {
      issues.push({ type: "error", message: "High AI detection risk. Content may appear machine-generated." });
    } else if (aiAnalysis.aiDetectionRisk === "medium") {
      issues.push({ type: "warning", message: "Moderate AI detection risk. Consider adding more personal voice and specific examples." });
    }

    const hasLowDensityKeyword = keywordDensity.some(k => k.status === "low" && k.keyword === targetKeyword);
    if (hasLowDensityKeyword) {
      issues.push({ type: "warning", message: `Target keyword "${targetKeyword}" density is low. Consider using it more naturally throughout the content.` });
    }

    const overallScore = Math.round(
      (basicMetrics.titleScore! * 0.15) +
      (basicMetrics.descriptionScore! * 0.15) +
      ((aiAnalysis.contentScore || 70) * 0.25) +
      ((aiAnalysis.keywordScore || 60) * 0.25) +
      ((aiAnalysis.readabilityScore || 70) * 0.20)
    );

    const result: SEOAnalysisResult = {
      overallScore,
      titleScore: basicMetrics.titleScore!,
      descriptionScore: basicMetrics.descriptionScore!,
      contentScore: aiAnalysis.contentScore || 70,
      keywordScore: aiAnalysis.keywordScore || 60,
      readabilityScore: aiAnalysis.readabilityScore || 70,
      aiDetectionRisk: aiAnalysis.aiDetectionRisk || "medium",
      issues,
      recommendations: aiAnalysis.recommendations || [],
      keywordSuggestions: aiAnalysis.keywordSuggestions || [],
      titleSuggestion: aiAnalysis.titleSuggestion,
      descriptionSuggestion: aiAnalysis.descriptionSuggestion,
      keywordDensity,
      competitorAnalysis,
      wordCount: basicMetrics.wordCount,
      headingCount: basicMetrics.headingCount,
      imageCount: countImages(article.content),
    };

    return NextResponse.json({ 
      analysis: result,
      benchmarks: categoryBenchmark ? [categoryBenchmark] : []
    });
  } catch (error) {
    console.error("SEO analysis error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "100");

  const recentArticles = await db
    .select({
      id: articles.id,
      title: articles.title,
      category: articles.category,
      vertical: articles.vertical,
      status: articles.status,
    })
    .from(articles)
    .limit(limit);

  return NextResponse.json({ articles: recentArticles });
}
