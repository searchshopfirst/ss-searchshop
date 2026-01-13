import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, manufacturers as manufacturersTable } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

// Normalize a name to a canonical form for deduplication
const getCanonicalName = (name: string): string => {
  return name.toLowerCase()
    .replace(/[,\.]/g, '')
    .replace(/\s*(rv|rvs|llc|inc|boats?|marine|motorsports?|powersports?|mfg|manufacturing|company|co)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

// Get multiple name variants for fuzzy matching
const getNameVariants = (name: string): string[] => {
  const lower = name.toLowerCase();
  const variants: string[] = [lower];
  const canonical = getCanonicalName(name);
  if (canonical && canonical !== lower) variants.push(canonical);
  
  const words = canonical.split(' ').filter(w => w.length > 0);
  if (words.length > 1) {
    variants.push(words[0]);
    variants.push(words.slice(0, 2).join(' '));
  }
  
  return variants;
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    // Get vehicle counts by make (get more than 10 to account for merging duplicates)
    const vehicleCounts = await db
      .select({
        name: vehicles.make,
        vehicleCount: sql<number>`count(*)::int`
      })
      .from(vehicles)
      .where(vertical ? eq(vehicles.vertical, vertical) : undefined)
      .groupBy(vehicles.make)
      .orderBy(desc(sql`count(*)`))
      .limit(30);

    // Get all manufacturer records for logo lookup
    const allManufacturers = await db
      .select({
        id: manufacturersTable.id,
        name: manufacturersTable.name,
        slug: manufacturersTable.slug,
        logoUrl: manufacturersTable.logoUrl,
      })
      .from(manufacturersTable);

    // Create a lookup map (case-insensitive name matching with multiple variants)
    const manufacturerLookup = new Map<string, typeof allManufacturers[0]>();
    // First pass: entries with logos (preferred)
    for (const m of allManufacturers) {
      if (m.name && m.logoUrl) {
        const variants = getNameVariants(m.name);
        for (const variant of variants) {
          if (!manufacturerLookup.has(variant) || !manufacturerLookup.get(variant)?.logoUrl) {
            manufacturerLookup.set(variant, m);
          }
        }
      }
    }
    // Second pass: entries without logos as fallback
    for (const m of allManufacturers) {
      if (m.name) {
        const variants = getNameVariants(m.name);
        for (const variant of variants) {
          if (!manufacturerLookup.has(variant)) {
            manufacturerLookup.set(variant, m);
          }
        }
      }
    }

    // Consolidate duplicates by canonical name (e.g., "Forest River" + "Forest River RV" = one entry)
    const consolidatedMap = new Map<string, {
      canonicalName: string;
      displayName: string;
      vehicleCount: number;
      manufacturerRecord: typeof allManufacturers[0] | undefined;
    }>();

    for (const vc of vehicleCounts) {
      const makeName = vc.name || '';
      const canonical = getCanonicalName(makeName);
      const variants = getNameVariants(makeName);
      
      // Find matching manufacturer record
      let manufacturerRecord: typeof allManufacturers[0] | undefined;
      for (const variant of variants) {
        manufacturerRecord = manufacturerLookup.get(variant);
        if (manufacturerRecord?.logoUrl) break;
      }
      if (!manufacturerRecord?.logoUrl) {
        for (const variant of variants) {
          const match = manufacturerLookup.get(variant);
          if (match) {
            manufacturerRecord = match;
            break;
          }
        }
      }

      const existing = consolidatedMap.get(canonical);
      if (existing) {
        // Merge: add counts, keep record with logo
        existing.vehicleCount += vc.vehicleCount;
        if (!existing.manufacturerRecord?.logoUrl && manufacturerRecord?.logoUrl) {
          existing.manufacturerRecord = manufacturerRecord;
        }
        // Prefer shorter display name (e.g., "Jayco" over "Jayco RV")
        if (makeName.length < existing.displayName.length) {
          existing.displayName = makeName;
        }
      } else {
        consolidatedMap.set(canonical, {
          canonicalName: canonical,
          displayName: makeName,
          vehicleCount: vc.vehicleCount,
          manufacturerRecord,
        });
      }
    }

    // Convert to array, filter for those with logos, sort by count, take top 10
    const featured = Array.from(consolidatedMap.values())
      .filter(item => item.manufacturerRecord?.logoUrl) // Only include manufacturers with logos
      .sort((a, b) => b.vehicleCount - a.vehicleCount)
      .slice(0, 10)
      .map((item, i) => ({
        id: item.manufacturerRecord?.id || String(i + 1),
        name: item.displayName,
        slug: item.manufacturerRecord?.slug || item.canonicalName.replace(/\s+/g, '-'),
        logoUrl: item.manufacturerRecord?.logoUrl || null,
        vertical: vertical || 'all',
        vehicleCount: item.vehicleCount,
        featured: true
      }));

    return NextResponse.json({ manufacturers: featured });
  } catch (error) {
    console.error("Get featured manufacturers error:", error);
    return NextResponse.json({ manufacturers: [] });
  }
}
