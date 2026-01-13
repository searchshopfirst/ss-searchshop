import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { manufacturers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
});

interface ManufacturerResearch {
  overview: string;
  history: string;
  keyFeatures: string[];
  targetCustomer: string;
  productLines: string[];
  pricePositioning: string;
  manufacturingQuality: string;
  warrantyInfo: string;
  popularModels: string[];
  awardsRecognition: string[];
  innovations: string[];
  headquarters: string;
  foundedYear: number | null;
  parentCompany: string;
  websiteUrl: string;
  customerService: string;
  dealerNetwork: string;
  partsAvailability: string;
  ownerCommunities: string[];
  resaleValue: string;
  financingPrograms: string;
  totalCostOwnership: string;
  competitors: string[];
  marketShare: string;
  strengths: string[];
  weaknesses: string[];
  manufacturingLocations: string[];
  employeeCount: string;
  annualProduction: string;
  leadership: string[];
  recentNews: string[];
  bestUseCases: string[];
  prosCons: { pros: string[]; cons: string[] };
  buyerTips: string[];
  modelsByBudget: { budget: string; midRange: string; premium: string; luxury: string };
  faqs: { question: string; answer: string }[];
  socialMedia: { facebook?: string; instagram?: string; youtube?: string; twitter?: string };
  sustainability: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const customInstructions = body.customInstructions || "";

    const manufacturerResult = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, id))
      .limit(1);

    if (manufacturerResult.length === 0) {
      return NextResponse.json({ error: "Manufacturer not found" }, { status: 404 });
    }

    const manufacturer = manufacturerResult[0];
    const verticals = manufacturer.shopTypes?.join(", ") || "vehicles";

    const prompt = `You are a comprehensive research assistant specializing in ${verticals} manufacturers. Research and provide exhaustive information about "${manufacturer.name}".

${customInstructions ? `Additional context: ${customInstructions}` : ""}

Provide a detailed JSON response with ALL of the following sections:

{
  "overview": "A 2-3 paragraph comprehensive overview of the company, what they manufacture, their market position, and what they're known for.",
  
  "history": "A detailed history including founding story, key milestones, growth phases, acquisitions, and evolution. Include specific dates.",
  
  "keyFeatures": ["5-8 key differentiators and unique selling points"],
  
  "targetCustomer": "Typical customer profile - demographics, lifestyle, needs, budget range.",
  
  "productLines": ["Main product categories/lines they manufacture"],
  
  "pricePositioning": "One of: 'Budget-Friendly', 'Mid-Range Value', 'Premium Mid-Range', 'Luxury', 'Ultra-Luxury' with brief explanation",
  
  "manufacturingQuality": "Build quality, materials, manufacturing processes, quality control reputation.",
  
  "warrantyInfo": "Standard warranty terms and notable warranty programs.",
  
  "popularModels": ["5-10 most popular/flagship models with brief descriptions"],
  
  "awardsRecognition": ["Notable industry awards, certifications, or recognition"],
  
  "innovations": ["Notable innovations, patents, or technological advancements"],
  
  "headquarters": "City, State/Country",
  
  "foundedYear": 1990,
  
  "parentCompany": "Parent company name or empty string",
  
  "websiteUrl": "Official website URL",
  
  "customerService": "Description of their customer service quality, responsiveness, and reputation.",
  
  "dealerNetwork": "Information about dealer network size, geographic coverage, and dealer quality.",
  
  "partsAvailability": "How easy it is to find replacement parts, aftermarket support, parts pricing.",
  
  "ownerCommunities": ["Owner clubs, forums, Facebook groups, rallies they host or sponsor"],
  
  "resaleValue": "How well their products hold value, depreciation rates, demand in used market.",
  
  "financingPrograms": "Special financing options, manufacturer financing, promotional rates.",
  
  "totalCostOwnership": "Factors affecting long-term ownership costs including maintenance, fuel, insurance.",
  
  "competitors": ["3-5 direct competitors in the same market segment"],
  
  "marketShare": "Estimated market position and share in their segment.",
  
  "strengths": ["5-7 key competitive advantages over other brands"],
  
  "weaknesses": ["3-5 common criticisms or areas where competitors may be stronger"],
  
  "manufacturingLocations": ["Factory locations where they build their products"],
  
  "employeeCount": "Approximate number of employees if known.",
  
  "annualProduction": "Approximate annual production volume if known.",
  
  "leadership": ["Key executives with titles - CEO, President, etc."],
  
  "recentNews": ["3-5 recent notable announcements, new models, or company news"],
  
  "bestUseCases": ["Ideal use scenarios - full-time living, weekend trips, family camping, etc."],
  
  "prosCons": {
    "pros": ["5-7 key advantages of buying this brand"],
    "cons": ["3-5 potential drawbacks or considerations"]
  },
  
  "buyerTips": ["5-7 tips for someone considering this brand"],
  
  "modelsByBudget": {
    "budget": "Best entry-level model recommendation with price range",
    "midRange": "Best mid-range model recommendation with price range",
    "premium": "Best premium model recommendation with price range",
    "luxury": "Best luxury/top-tier model recommendation with price range"
  },
  
  "faqs": [
    {"question": "Common question 1?", "answer": "Detailed answer"},
    {"question": "Common question 2?", "answer": "Detailed answer"},
    {"question": "Common question 3?", "answer": "Detailed answer"},
    {"question": "Common question 4?", "answer": "Detailed answer"},
    {"question": "Common question 5?", "answer": "Detailed answer"}
  ],
  
  "socialMedia": {
    "facebook": "Facebook page URL if known",
    "instagram": "Instagram handle if known",
    "youtube": "YouTube channel URL if known",
    "twitter": "Twitter/X handle if known"
  },
  
  "sustainability": "Environmental initiatives, eco-friendly features, green certifications, sustainability efforts."
}

Important guidelines:
- Be factual and accurate. Indicate uncertainty if unsure.
- For ${verticals} specifically, focus on relevant features (RVs: floorplans, towing; boats: hull design; etc.)
- Make content engaging and useful for potential buyers.
- Provide real information, not generic placeholders.
- If information is not available for a field, provide your best knowledge or leave empty.

Respond ONLY with the JSON object, no additional text.`;

    const response = await openai.chat.completions.create({
      model: "gemini-2.5-flash",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 8192,
    });

    const content = response.choices[0]?.message?.content || "{}";
    
    let research: ManufacturerResearch;
    try {
      const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      research = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      return NextResponse.json({ 
        error: "Failed to parse AI response",
        rawContent: content 
      }, { status: 500 });
    }

    const updateData: Record<string, any> = {
      aiGeneratedOverview: research.overview,
      aiGeneratedHistory: research.history,
      aiGeneratedKeyFeatures: research.keyFeatures,
      aiGeneratedTargetCustomer: research.targetCustomer,
      aiGeneratedProductLines: research.productLines,
      aiGeneratedPricePositioning: research.pricePositioning,
      aiGeneratedManufacturingQuality: research.manufacturingQuality,
      aiGeneratedWarrantyInfo: research.warrantyInfo,
      aiGeneratedPopularModels: research.popularModels,
      aiGeneratedAwards: research.awardsRecognition,
      aiGeneratedInnovations: research.innovations,
      aiGeneratedCustomerService: research.customerService,
      aiGeneratedDealerNetwork: research.dealerNetwork,
      aiGeneratedPartsAvailability: research.partsAvailability,
      aiGeneratedOwnerCommunities: research.ownerCommunities,
      aiGeneratedResaleValue: research.resaleValue,
      aiGeneratedFinancingPrograms: research.financingPrograms,
      aiGeneratedTotalCostOwnership: research.totalCostOwnership,
      aiGeneratedCompetitors: research.competitors,
      aiGeneratedMarketShare: research.marketShare,
      aiGeneratedStrengths: research.strengths,
      aiGeneratedWeaknesses: research.weaknesses,
      aiGeneratedManufacturingLocations: research.manufacturingLocations,
      aiGeneratedEmployeeCount: research.employeeCount,
      aiGeneratedAnnualProduction: research.annualProduction,
      aiGeneratedLeadership: research.leadership,
      aiGeneratedRecentNews: research.recentNews,
      aiGeneratedBestUseCases: research.bestUseCases,
      aiGeneratedProsCons: JSON.stringify(research.prosCons),
      aiGeneratedBuyerTips: research.buyerTips,
      aiGeneratedModelsByBudget: JSON.stringify(research.modelsByBudget),
      aiGeneratedFaqs: JSON.stringify(research.faqs),
      aiGeneratedSocialMedia: JSON.stringify(research.socialMedia),
      aiGeneratedSustainability: research.sustainability,
      aiContentGeneratedAt: new Date(),
      aiContentApproved: false,
      updatedAt: new Date(),
    };

    if (research.headquarters && !manufacturer.headquarters) {
      updateData.headquarters = research.headquarters;
    }
    if (research.foundedYear && !manufacturer.foundedYear) {
      updateData.foundedYear = research.foundedYear;
    }
    if (research.parentCompany && !manufacturer.parentCompany) {
      updateData.parentCompany = research.parentCompany;
    }
    if (research.websiteUrl && !manufacturer.websiteUrl) {
      updateData.websiteUrl = research.websiteUrl;
    }

    await db
      .update(manufacturers)
      .set(updateData)
      .where(eq(manufacturers.id, id));

    return NextResponse.json({
      success: true,
      manufacturerId: id,
      research: {
        ...research,
        status: "pending_approval"
      }
    });
  } catch (error) {
    console.error("Generate content error:", error);
    return NextResponse.json({ 
      error: "Failed to generate content",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}
