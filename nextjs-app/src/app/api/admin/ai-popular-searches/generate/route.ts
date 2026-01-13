import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { aiPopularSearchSuggestions, vehicles, rvTypes } from "@/lib/db/schema";
import { sql, and, eq, or, isNull } from "drizzle-orm";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

async function getInventoryData(vertical: string) {
  const verticalLower = vertical.toLowerCase();
  
  const makeData = await db
    .select({
      name: vehicles.make,
      count: sql<number>`count(*)::int`,
    })
    .from(vehicles)
    .where(and(
      sql`LOWER(${vehicles.vertical}) = ${verticalLower}`,
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
      sql`${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`
    ))
    .groupBy(vehicles.make)
    .orderBy(sql`count(*) DESC`)
    .limit(30);

  const priceStats = await db
    .select({
      minPrice: sql<number>`MIN(advertised_price)::int`,
      maxPrice: sql<number>`MAX(advertised_price)::int`,
      avgPrice: sql<number>`AVG(advertised_price)::int`,
    })
    .from(vehicles)
    .where(and(
      sql`LOWER(${vehicles.vertical}) = ${verticalLower}`,
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
      sql`advertised_price IS NOT NULL AND advertised_price > 0`
    ));

  const yearStats = await db
    .select({
      minYear: sql<number>`MIN(${vehicles.year})::int`,
      maxYear: sql<number>`MAX(${vehicles.year})::int`,
    })
    .from(vehicles)
    .where(and(
      sql`LOWER(${vehicles.vertical}) = ${verticalLower}`,
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
      sql`${vehicles.year} IS NOT NULL`
    ));

  let typeData: { id: string; displayName: string; count: number }[] = [];
  
  if (verticalLower === 'rv') {
    const activeVehicleCondition = and(
      eq(vehicles.vertical, 'rv'),
      eq(vehicles.isActive, true),
      or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status))
    );
    
    const typesWithCounts = await db
      .select({
        id: rvTypes.id,
        displayName: rvTypes.displayName,
        count: sql<number>`COUNT(${vehicles.id})::int`,
      })
      .from(rvTypes)
      .innerJoin(vehicles, and(eq(vehicles.rvTypeId, rvTypes.id), activeVehicleCondition))
      .groupBy(rvTypes.id, rvTypes.displayName)
      .orderBy(sql`COUNT(${vehicles.id}) DESC`);
    
    typeData = typesWithCounts;
  } else {
    const conditionData = await db
      .select({
        condition: vehicles.condition,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        sql`LOWER(${vehicles.vertical}) = ${verticalLower}`,
        eq(vehicles.isActive, true),
        or(eq(vehicles.status, 'In Stock'), isNull(vehicles.status)),
        sql`${vehicles.condition} IS NOT NULL`
      ))
      .groupBy(vehicles.condition)
      .orderBy(sql`count(*) DESC`);
    
    typeData = conditionData.map(c => ({
      id: c.condition || '',
      displayName: c.condition || '',
      count: c.count
    }));
  }

  return {
    makes: makeData.map(m => ({ name: m.name, count: m.count })),
    types: typeData,
    priceRange: priceStats[0] || { minPrice: 0, maxPrice: 500000, avgPrice: 50000 },
    yearRange: yearStats[0] || { minYear: 2015, maxYear: 2024 },
  };
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { vertical, count = 10 } = body;

    if (!vertical) {
      return NextResponse.json(
        { error: "Vertical is required" },
        { status: 400 }
      );
    }

    const inventoryData = await getInventoryData(vertical);

    const verticalNames: Record<string, string> = {
      rv: "RVs and motorhomes",
      boat: "boats and watercraft",
      auto: "cars, trucks, and automobiles",
      cycle: "motorcycles and bikes",
      atv: "ATVs, UTVs, and off-road vehicles",
      snowmobile: "snowmobiles and sleds",
    };

    const verticalDescription = verticalNames[vertical] || vertical;
    
    const topMakes = inventoryData.makes.slice(0, 15).map(m => `${m.name} (${m.count} listings)`).join(', ');
    const typesInfo = inventoryData.types.slice(0, 10).map(t => `${t.displayName} [id: ${t.id}] (${t.count} listings)`).join(', ');

    const prompt = `Generate ${count} popular search suggestions for a marketplace selling ${verticalDescription}.

IMPORTANT: Use ONLY the actual inventory data provided below. Do not make up brands or types that don't exist in our inventory.

AVAILABLE INVENTORY DATA:
- Top Makes: ${topMakes}
- ${vertical === 'rv' ? 'RV Types' : 'Conditions'}: ${typesInfo}
- Price Range: $${inventoryData.priceRange.minPrice?.toLocaleString() || '0'} - $${inventoryData.priceRange.maxPrice?.toLocaleString() || '500,000'} (avg: $${inventoryData.priceRange.avgPrice?.toLocaleString() || '50,000'})
- Year Range: ${inventoryData.yearRange.minYear || 2015} - ${inventoryData.yearRange.maxYear || 2024}

URL PARAMETER FORMAT - Use these exact parameter names:
- For makes: makes=<exact make name from list above>
- For ${vertical === 'rv' ? 'RV types' : 'conditions'}: vehicleTypes=<exact type id from list above>
- For price: minPrice=<number>&maxPrice=<number>
- For year: minYear=<number>&maxYear=<number>
- For condition: condition=New or condition=Used

Generate search suggestions that:
1. Use ONLY makes from the list above
2. Use ONLY type IDs from the list above (the part in [id: ...])
3. Create compelling combinations (make + price range, type + year, etc.)
4. Focus on searches likely to have good results based on inventory counts

Return JSON with: name (display label), urlParams (valid search params), aiReasoning, trendScore (1-100), searchVolume

Example for RV:
{
  "suggestions": [
    {
      "name": "Winnebago Class A Under $150K",
      "urlParams": "makes=Winnebago&vehicleTypes=class-a&maxPrice=150000",
      "aiReasoning": "Popular brand with strong inventory in affordable luxury segment",
      "trendScore": 88,
      "searchVolume": "12K"
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "You are a search optimization expert. Generate search suggestions using ONLY the inventory data provided. Do not invent makes or types. Return valid JSON with a 'suggestions' array.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });

    const responseText = completion.choices[0]?.message?.content || "{}";
    let suggestions: any[] = [];
    
    try {
      const parsed = JSON.parse(responseText);
      if (Array.isArray(parsed)) {
        suggestions = parsed;
      } else if (parsed.suggestions && Array.isArray(parsed.suggestions)) {
        suggestions = parsed.suggestions;
      } else if (parsed.searches && Array.isArray(parsed.searches)) {
        suggestions = parsed.searches;
      } else if (parsed.items && Array.isArray(parsed.items)) {
        suggestions = parsed.items;
      } else if (parsed.data && Array.isArray(parsed.data)) {
        suggestions = parsed.data;
      } else {
        const arrayKey = Object.keys(parsed).find(key => Array.isArray(parsed[key]));
        if (arrayKey) {
          suggestions = parsed[arrayKey];
        }
      }
      console.log(`AI response parsed, found ${suggestions.length} suggestions`);
    } catch (e) {
      console.error("Failed to parse AI response:", e, responseText);
      return NextResponse.json(
        { error: "Failed to parse AI response" },
        { status: 500 }
      );
    }

    const insertPromises = suggestions.map(async (suggestion) => {
      try {
        const [inserted] = await db
          .insert(aiPopularSearchSuggestions)
          .values({
            name: suggestion.name,
            url: `/${vertical}/search?${suggestion.urlParams || ""}`,
            vertical: vertical,
            trendScore: suggestion.trendScore || Math.floor(Math.random() * 40) + 60,
            searchVolume: suggestion.searchVolume || "10K",
            aiReasoning: suggestion.aiReasoning || "AI-generated suggestion based on market trends",
            sourceQuery: suggestion.name.toLowerCase(),
            status: "pending",
          })
          .returning();
        return inserted;
      } catch (e) {
        console.error("Error inserting suggestion:", e);
        return null;
      }
    });
    
    const results = await Promise.all(insertPromises);
    const generatedSuggestions = results.filter(Boolean);

    return NextResponse.json({
      success: true,
      message: `Generated ${generatedSuggestions.length} AI suggestions for ${vertical}`,
      generated: generatedSuggestions.length,
      suggestions: generatedSuggestions,
      inventoryStats: {
        makesCount: inventoryData.makes.length,
        typesCount: inventoryData.types.length,
        priceRange: inventoryData.priceRange,
        yearRange: inventoryData.yearRange,
      }
    });
  } catch (error) {
    console.error("AI popular searches generate error:", error);
    return NextResponse.json(
      { error: "Failed to generate AI popular search suggestions" },
      { status: 500 }
    );
  }
}
