import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { 
  vehicles,
  rvMakes, rvModels,
  boatMakes, boatModels,
  cycleMakes, cycleModels,
  atvMakes, atvModels,
  autoMakes, autoModels,
  snowmobileMakes, snowmobileModels
} from "@/lib/db/schema";
import { eq, and, sql, isNotNull, asc, inArray } from "drizzle-orm";

const verticalTables = {
  rv: { makes: rvMakes, models: rvModels, makeIdField: 'rvMakeId' as const, label: 'RV' },
  boat: { makes: boatMakes, models: boatModels, makeIdField: 'boatMakeId' as const, label: 'Boat' },
  cycle: { makes: cycleMakes, models: cycleModels, makeIdField: 'cycleMakeId' as const, label: 'Motorcycle' },
  atv: { makes: atvMakes, models: atvModels, makeIdField: 'atvMakeId' as const, label: 'ATV' },
  auto: { makes: autoMakes, models: autoModels, makeIdField: 'autoMakeId' as const, label: 'Auto' },
  snowmobile: { makes: snowmobileMakes, models: snowmobileModels, makeIdField: 'snowmobileMakeId' as const, label: 'Snowmobile' },
};

type VerticalKey = keyof typeof verticalTables;

interface FuzzySuggestion {
  value: string;
  type: 'make' | 'model';
  similarity: number;
  vertical?: string;
}

async function getFuzzyMatches(
  query: string, 
  vertical: string | null,
  minSimilarity: number = 0.25
): Promise<{ suggestions: FuzzySuggestion[], correction: { original: string, suggested: string } | null }> {
  const suggestions: FuzzySuggestion[] = [];
  
  try {
    // Fuzzy match against vehicle makes using pg_trgm
    const fuzzyMakes = await db.execute(sql`
      SELECT 
        make as value,
        'make' as type,
        similarity(LOWER(make), LOWER(${query})) as sim,
        vertical
      FROM vehicles
      WHERE is_active = true 
        AND status = 'In Stock'
        AND make IS NOT NULL
        ${vertical && vertical !== 'all' ? sql`AND LOWER(vertical) = LOWER(${vertical})` : sql``}
        AND similarity(LOWER(make), LOWER(${query})) > ${minSimilarity}
      GROUP BY make, vertical
      ORDER BY sim DESC
      LIMIT 8
    `);

    // Fuzzy match against vehicle models
    const fuzzyModels = await db.execute(sql`
      SELECT 
        model as value,
        'model' as type,
        similarity(LOWER(model), LOWER(${query})) as sim,
        vertical
      FROM vehicles
      WHERE is_active = true 
        AND status = 'In Stock'
        AND model IS NOT NULL
        ${vertical && vertical !== 'all' ? sql`AND LOWER(vertical) = LOWER(${vertical})` : sql``}
        AND similarity(LOWER(model), LOWER(${query})) > ${minSimilarity}
      GROUP BY model, vertical
      ORDER BY sim DESC
      LIMIT 8
    `);

    const seen = new Set<string>();
    
    for (const row of [...(fuzzyMakes.rows || []), ...(fuzzyModels.rows || [])]) {
      const r = row as any;
      const key = `${r.type}-${r.value?.toLowerCase()}`;
      if (r.value && !seen.has(key)) {
        seen.add(key);
        suggestions.push({
          value: r.value,
          type: r.type,
          similarity: parseFloat(r.sim) || 0,
          vertical: r.vertical,
        });
      }
    }

    // Sort by similarity
    suggestions.sort((a, b) => b.similarity - a.similarity);

    // Generate correction if top match is fuzzy but good
    const topMatch = suggestions[0];
    const correction = topMatch && topMatch.similarity >= 0.35 && topMatch.similarity < 0.9
      ? { original: query, suggested: topMatch.value }
      : null;

    return { suggestions: suggestions.slice(0, 5), correction };
  } catch (error) {
    console.error("Fuzzy match error:", error);
    return { suggestions: [], correction: null };
  }
}

function parseYearFromQuery(rawQuery: string): { parsedYear: number | null; query: string } {
  let parsedYear: number | null = null;
  let query = rawQuery;
  
  const yearMatch = rawQuery.match(/^(\d{4})\s+(.+)$/) ||
                    rawQuery.match(/^(\d{2})\s+(.+)$/) ||
                    rawQuery.match(/^(.+)\s+(\d{4})$/) ||
                    rawQuery.match(/^(.+)\s+(\d{2})$/);
  
  if (yearMatch) {
    const [, firstPart, secondPart] = yearMatch;
    const isFirstYear = /^\d+$/.test(firstPart);
    const yearStr = isFirstYear ? firstPart : secondPart;
    const searchPart = isFirstYear ? secondPart : firstPart;
    
    const yearNum = parseInt(yearStr, 10);
    if (yearStr.length === 4 && yearNum >= 1990 && yearNum <= 2099) {
      parsedYear = yearNum;
      query = searchPart.trim();
    } else if (yearStr.length === 2) {
      const fullYear = yearNum <= 30 ? 2000 + yearNum : 1900 + yearNum;
      if (fullYear >= 1990 && fullYear <= 2099) {
        parsedYear = fullYear;
        query = searchPart.trim();
      }
    }
  }
  
  return { parsedYear, query };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQuery = (searchParams.get("q") || "").trim().toLowerCase();
    const vertical = (searchParams.get("vertical") || "rv").toLowerCase();
    
    if (!rawQuery || rawQuery.length < 1) {
      return NextResponse.json({ suggestions: [] });
    }

    const { parsedYear, query } = parseYearFromQuery(rawQuery);

    if (vertical === "all") {
      const allSuggestions: Array<{
        type: 'make' | 'model';
        id: string;
        label: string;
        value: string;
        vertical: string;
        verticalLabel: string;
        makeId?: string;
        makeName?: string;
        year?: number | null;
      }> = [];

      const verticalKeys = Object.keys(verticalTables) as VerticalKey[];
      
      await Promise.all(verticalKeys.map(async (v) => {
        const t = verticalTables[v];
        
        const matchingMakes = await db
          .select()
          .from(t.makes)
          .where(sql`LOWER(${t.makes.displayName}) LIKE ${`%${query}%`}`)
          .orderBy(asc(t.makes.sortOrder))
          .limit(3);
        
        matchingMakes.forEach(m => {
          const labelWithYear = parsedYear ? `${parsedYear} ${m.displayName}` : m.displayName;
          allSuggestions.push({
            type: 'make',
            id: m.id,
            label: labelWithYear,
            value: m.displayName,
            vertical: v,
            verticalLabel: t.label,
            year: parsedYear,
          });
        });
        
        const matchingModels = await db
          .select()
          .from(t.models)
          .where(sql`LOWER(${t.models.displayName}) LIKE ${`%${query}%`}`)
          .orderBy(asc(t.models.sortOrder))
          .limit(3);
        
        if (matchingModels.length > 0) {
          const makeIdField = t.makeIdField;
          const makeIds = Array.from(new Set(matchingModels.map(m => (m as any)[makeIdField] as string)));
          const makes = makeIds.length > 0
            ? await db.select().from(t.makes).where(inArray(t.makes.id, makeIds))
            : [];
          
          const makeMap = makes.reduce((acc, make) => {
            acc[make.id] = make.displayName;
            return acc;
          }, {} as Record<string, string>);
          
          matchingModels
            .filter(m => makeMap[(m as any)[makeIdField] as string])
            .forEach(m => {
              const makeId = (m as any)[makeIdField] as string;
              const baseName = `${makeMap[makeId]} ${m.displayName}`;
              const labelWithYear = parsedYear ? `${parsedYear} ${baseName}` : baseName;
              allSuggestions.push({
                type: 'model',
                id: m.id,
                label: labelWithYear,
                value: m.displayName,
                vertical: v,
                verticalLabel: t.label,
                makeId,
                makeName: makeMap[makeId],
                year: parsedYear,
              });
            });
        }
      }));

      allSuggestions.sort((a, b) => {
        const aLower = a.label.toLowerCase();
        const bLower = b.label.toLowerCase();
        const aExact = aLower === query;
        const bExact = bLower === query;
        const aStarts = aLower.startsWith(query);
        const bStarts = bLower.startsWith(query);
        
        if (aExact && !bExact) return -1;
        if (bExact && !aExact) return 1;
        if (aStarts && !bStarts) return -1;
        if (bStarts && !aStarts) return 1;
        return aLower.localeCompare(bLower);
      });

      // Add fuzzy matching for cross-vertical search if few results
      let correction: { original: string; suggested: string } | null = null;
      if (allSuggestions.length < 3 && query.length >= 2) {
        const fuzzy = await getFuzzyMatches(query, null);
        correction = fuzzy.correction;
        
        const existingValues = new Set(allSuggestions.map(s => s.value.toLowerCase()));
        for (const fs of fuzzy.suggestions) {
          if (!existingValues.has(fs.value.toLowerCase()) && fs.vertical) {
            existingValues.add(fs.value.toLowerCase());
            allSuggestions.push({
              type: fs.type,
              id: `fuzzy-${fs.type}-${fs.value}`,
              label: parsedYear ? `${parsedYear} ${fs.value}` : fs.value,
              value: fs.value,
              vertical: fs.vertical,
              verticalLabel: verticalTables[fs.vertical as VerticalKey]?.label || fs.vertical.toUpperCase(),
              year: parsedYear,
            } as any);
          }
        }
      }

      return NextResponse.json({ suggestions: allSuggestions.slice(0, 10), correction });
    }

    const tables = verticalTables[vertical as VerticalKey] || verticalTables.rv;

    const matchingMakes = await db
      .select()
      .from(tables.makes)
      .where(sql`LOWER(${tables.makes.displayName}) LIKE ${`%${query}%`}`)
      .orderBy(asc(tables.makes.sortOrder))
      .limit(5);

    const matchingModels = await db
      .select()
      .from(tables.models)
      .where(sql`LOWER(${tables.models.displayName}) LIKE ${`%${query}%`}`)
      .orderBy(asc(tables.models.sortOrder))
      .limit(5);

    const matchingFloorplans = await db
      .selectDistinct({ floorplan: vehicles.floorplan })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.vertical, vertical),
          sql`LOWER(${vehicles.floorplan}) LIKE ${`%${query}%`}`,
          isNotNull(vehicles.floorplan),
          sql`${vehicles.floorplan} != ''`
        )
      )
      .limit(5);

    const makeIdField = tables.makeIdField;
    const makeIds = Array.from(new Set(matchingModels.map(m => (m as any)[makeIdField] as string)));
    const makes = makeIds.length > 0 
      ? await db.select().from(tables.makes).where(inArray(tables.makes.id, makeIds))
      : [];
    
    const makeMap = makes.reduce((acc, make) => {
      acc[make.id] = make.displayName;
      return acc;
    }, {} as Record<string, string>);

    const suggestions = [
      ...matchingMakes.map(m => ({
        type: 'make' as const,
        id: m.id,
        label: parsedYear ? `${parsedYear} ${m.displayName}` : m.displayName,
        value: m.displayName,
        year: parsedYear,
      })),
      ...matchingModels
        .filter(m => makeMap[(m as any)[makeIdField] as string])
        .map(m => {
          const makeId = (m as any)[makeIdField] as string;
          const baseName = `${makeMap[makeId]} ${m.displayName}`;
          return {
            type: 'model' as const,
            id: m.id,
            label: parsedYear ? `${parsedYear} ${baseName}` : baseName,
            value: m.displayName,
            makeId,
            makeName: makeMap[makeId],
            year: parsedYear,
          };
        }),
      ...matchingFloorplans
        .filter(f => f.floorplan)
        .map((f, idx) => ({
          type: 'floorplan' as const,
          id: `floorplan-${idx}`,
          label: parsedYear ? `${parsedYear} ${f.floorplan!}` : f.floorplan!,
          value: f.floorplan!,
          year: parsedYear,
        })),
    ];

    // If few exact matches found, try fuzzy matching for typo tolerance
    let correction: { original: string; suggested: string } | null = null;
    if (suggestions.length < 3 && query.length >= 2) {
      const fuzzy = await getFuzzyMatches(query, vertical);
      correction = fuzzy.correction;
      
      // Add fuzzy suggestions that aren't already in the list
      const existingValues = new Set(suggestions.map(s => s.value.toLowerCase()));
      for (const fs of fuzzy.suggestions) {
        if (!existingValues.has(fs.value.toLowerCase())) {
          existingValues.add(fs.value.toLowerCase());
          suggestions.push({
            type: fs.type,
            id: `fuzzy-${fs.type}-${fs.value}`,
            label: parsedYear ? `${parsedYear} ${fs.value}` : fs.value,
            value: fs.value,
            year: parsedYear,
            isFuzzy: true,
            similarity: fs.similarity,
          } as any);
        }
      }
    }

    return NextResponse.json({ suggestions, correction });
  } catch (error) {
    console.error("Search autocomplete error:", error);
    return NextResponse.json({ suggestions: [], correction: null });
  }
}
