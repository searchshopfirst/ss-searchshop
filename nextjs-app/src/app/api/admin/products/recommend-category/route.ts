import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { db } from "@/lib/db";
import { productCategories } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const VERTICALS = ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];

const VEHICLE_TYPES_BY_VERTICAL: Record<string, string[]> = {
  rv: [
    "Travel Trailer",
    "Fifth Wheel",
    "Class A",
    "Class B",
    "Class C",
    "Toy Hauler",
    "Pop-Up Camper",
    "Truck Camper",
    "Teardrop",
    "Park Model",
  ],
  boat: [
    "Bass Boat",
    "Bowrider",
    "Center Console",
    "Cruiser",
    "Deck Boat",
    "Fishing Boat",
    "Houseboat",
    "Jet Boat",
    "Pontoon",
    "PWC / Jet Ski",
    "Sailboat",
    "Ski / Wake Boat",
    "Yacht",
  ],
  auto: [
    "Sedan",
    "SUV",
    "Truck",
    "Coupe",
    "Hatchback",
    "Van",
    "Wagon",
    "Convertible",
    "Electric",
    "Hybrid",
    "Luxury",
    "Sports Car",
  ],
  cycle: [
    "Cruiser",
    "Sport Bike",
    "Touring",
    "Standard",
    "Dual Sport",
    "Off-Road / Dirt",
    "Scooter",
    "Trike",
  ],
  atv: [
    "Utility ATV",
    "Sport ATV",
    "Youth ATV",
    "Side-by-Side / UTV",
  ],
  snowmobile: [
    "Trail",
    "Mountain",
    "Crossover",
    "Utility",
    "Performance",
  ],
};

const ACCESSORY_CATEGORIES_BY_VERTICAL: Record<string, Array<{ id: string; name: string; examples: string[] }>> = {
  rv: [
    { id: "exterior-upgrades", name: "Exterior Upgrades", examples: ["Awnings", "Leveling systems", "Storage solutions", "Bike racks"] },
    { id: "interior-comfort", name: "Interior Comfort", examples: ["Bedding", "Organizers", "Portable appliances", "Fans", "Lighting"] },
    { id: "power-offgrid", name: "Power & Off-Grid", examples: ["Solar panels", "Batteries", "Generators", "Inverters", "Shore power adapters"] },
    { id: "safety-maintenance", name: "Safety & Maintenance", examples: ["Tire monitors", "Tool kits", "RV cleaners", "Fire extinguishers"] },
    { id: "towing-mobility", name: "Towing & Mobility", examples: ["Hitches", "Brake controllers", "Towing mirrors", "Weight distribution"] },
  ],
  boat: [
    { id: "on-deck-essentials", name: "On-Deck Essentials", examples: ["Life jackets", "Dock lines", "Fenders", "Anchors"] },
    { id: "electronics-navigation", name: "Electronics & Navigation", examples: ["Chartplotters", "Fish finders", "VHF radios", "GPS units"] },
    { id: "engine-performance", name: "Engine & Performance", examples: ["Propellers", "Trim tabs", "Fuel filters", "Oil"] },
    { id: "fishing-gear", name: "Fishing Gear", examples: ["Rod holders", "Tackle storage", "Live wells", "Fishing seats"] },
    { id: "comfort-covers", name: "Comfort & Covers", examples: ["Bimini tops", "Seat covers", "Boat covers", "Cushions"] },
  ],
  auto: [
    { id: "exterior-protection", name: "Exterior Protection", examples: ["Ceramic coatings", "Car covers", "Paint protection", "Mud flaps"] },
    { id: "interior-tech", name: "Interior Tech", examples: ["Dash cams", "Phone mounts", "Bluetooth adapters", "Seat covers"] },
    { id: "performance-handling", name: "Performance & Handling", examples: ["Tires", "Suspension kits", "Air intakes", "Brake pads"] },
    { id: "safety-emergency", name: "Safety & Emergency", examples: ["Jump starters", "Roadside kits", "First aid kits"] },
    { id: "cargo-organization", name: "Cargo & Organization", examples: ["Roof racks", "Storage bins", "Cargo nets", "Trunk organizers"] },
  ],
  cycle: [
    { id: "riding-gear", name: "Riding Gear", examples: ["Helmets", "Jackets", "Gloves", "Boots"] },
    { id: "performance-parts", name: "Performance Parts", examples: ["Exhaust systems", "ECU tuners", "Air filters"] },
    { id: "luggage-touring", name: "Luggage & Touring", examples: ["Saddlebags", "Tank bags", "Tail bags", "Top cases"] },
    { id: "maintenance-care", name: "Maintenance & Care", examples: ["Motorcycle stands", "Cleaners", "Chain tools", "Oil"] },
    { id: "safety-visibility", name: "Safety & Visibility", examples: ["LED lights", "Crash bars", "Mirrors"] },
  ],
  atv: [
    { id: "protection-armor", name: "Protection & Armor", examples: ["Skid plates", "Bumpers", "Hand guards"] },
    { id: "utility-work", name: "Utility & Work", examples: ["Snow plows", "Winches", "Sprayers", "Tow straps"] },
    { id: "trail-performance", name: "Trail Performance", examples: ["Tires", "Suspension kits", "Clutch kits"] },
    { id: "storage-racks", name: "Storage & Racks", examples: ["Cargo boxes", "Gun mounts", "Bow mounts"] },
    { id: "safety-rider-gear", name: "Safety & Rider Gear", examples: ["Helmets", "Goggles", "Communication systems"] },
  ],
  snowmobile: [
    { id: "winter-riding-gear", name: "Winter Riding Gear", examples: ["Heated helmets", "Heated jackets", "Balaclavas"] },
    { id: "track-suspension", name: "Track & Suspension", examples: ["Track studs", "Shocks", "Skis", "Springs"] },
    { id: "performance-upgrades", name: "Performance Upgrades", examples: ["Clutch kits", "Exhaust systems", "Air filters"] },
    { id: "storage-transport", name: "Storage & Transport", examples: ["Trailer accessories", "Sled covers", "Ramps"] },
    { id: "safety-rescue", name: "Safety & Rescue", examples: ["Avalanche beacons", "GPS trackers", "Tow ropes"] },
  ],
};

export async function POST(request: Request) {
  try {
    const { productName, productDescription, brand } = await request.json();

    if (!productName) {
      return NextResponse.json(
        { error: "Product name is required" },
        { status: 400 }
      );
    }

    const categories = await db
      .select({ id: productCategories.id, name: productCategories.name, slug: productCategories.slug })
      .from(productCategories)
      .where(eq(productCategories.isActive, true));

    const categoryNames = categories.map(c => `${c.name} (${c.slug})`).join(", ");
    const verticalNames = VERTICALS.join(", ");
    
    const vehicleTypesDesc = Object.entries(VEHICLE_TYPES_BY_VERTICAL)
      .map(([v, types]) => `${v}: ${types.join(", ")}`)
      .join("\n");
    
    const accessoryCategoriesDesc = Object.entries(ACCESSORY_CATEGORIES_BY_VERTICAL)
      .map(([v, cats]) => `${v}: ${cats.map(c => `${c.id} (${c.name})`).join(", ")}`)
      .join("\n");

    const apiKey = process.env.GEMINI_API_KEY || process.env.AI_INTEGRATIONS_GEMINI_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json({
        success: true,
        recommendations: {
          categoryId: null,
          verticals: ["rv"],
          vehicleTypesByVertical: {},
          accessoryCategories: [],
          confidence: "low",
          reasoning: "AI not configured - defaulting to RV"
        }
      });
    }

    const genAI = new GoogleGenAI({ apiKey });

    const prompt = `You are a product categorization expert for a multi-vertical vehicle marketplace. Analyze this product and provide comprehensive placement recommendations.

Product Name: ${productName}
Brand: ${brand || "Unknown"}
Description: ${productDescription || "No description"}

Available Legacy Categories: ${categoryNames}
Available Vehicle Verticals: ${verticalNames}

Vehicle Types by Vertical:
${vehicleTypesDesc}

Accessory Categories by Vertical:
${accessoryCategoriesDesc}

IMPORTANT: Products can belong to MULTIPLE verticals, vehicle types, and accessory categories. Be generous with categorization - if a product could reasonably be used with a vehicle type, include it.

Based on this product, determine ALL of the following:
1. A SHORT, CONCISE product name (40-60 characters max) that captures the key product identity. Remove excessive specs, sizes, model numbers, and marketing fluff. Keep brand name if well-known.
2. Which legacy category best fits (from the available categories list)
3. ALL vehicle verticals this product is relevant for (can be multiple - e.g., a tire pump could be for rv, boat, auto, cycle, atv)
4. For EACH selected vertical, which specific vehicle types the product applies to (or leave empty for "all types")
5. Which accessory categories the product fits into (can be multiple across different verticals)

Respond ONLY in this exact JSON format:
{
  "shortName": "Concise Product Name Here",
  "categoryName": "exact category name from the list or null",
  "verticals": ["array", "of", "all", "relevant", "verticals"],
  "vehicleTypesByVertical": {
    "vertical1": ["Type1", "Type2"],
    "vertical2": []
  },
  "accessoryCategories": ["category-id-1", "category-id-2"],
  "confidence": "high" | "medium" | "low",
  "reasoning": "brief explanation of categorization logic"
}

Short Name Examples:
- "DEWALT 20V MAX Cordless Drill/Driver Kit, 1/2-Inch (DCD771C2)" -> "DEWALT 20V Cordless Drill Kit"
- "Garmin ECHOMAP UHD2 93sv, 9-inch Chartplotter/Sonar Combo with US Coastal Maps and Transducer" -> "Garmin ECHOMAP 9-inch Chartplotter"
- "Progressive Industries EMS-PT30X Portable RV Surge Protector with Weather Shield - 30 Amp" -> "Progressive 30A RV Surge Protector"

Examples:
- A portable air compressor could apply to: rv (all types), boat (all types), auto (all types), cycle (all types), atv (all types) with accessory categories like safety-maintenance, safety-emergency
- A fish finder applies to: boat only, with accessory category electronics-navigation
- A motorcycle helmet applies to: cycle only with riding-gear, and possibly atv with safety-rider-gear
- An RV surge protector applies to: rv only with power-offgrid
- General camping gear might apply to: rv, atv, snowmobile with various categories

Be thorough - include all reasonable matches. Users can always uncheck categories they don't want.`;

    const result = await genAI.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });
    const responseText = result.text || "";
    
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({
        success: true,
        recommendations: {
          categoryId: null,
          verticals: ["rv"],
          vehicleTypesByVertical: {},
          accessoryCategories: [],
          confidence: "low",
          reasoning: "Could not parse AI response"
        }
      });
    }

    const aiResponse = JSON.parse(jsonMatch[0]);
    
    let categoryId = null;
    if (aiResponse.categoryName) {
      const suggestedName = aiResponse.categoryName.toLowerCase();
      let matchedCategory = categories.find(
        c => c.name.toLowerCase() === suggestedName
      );
      if (!matchedCategory) {
        matchedCategory = categories.find(
          c => suggestedName.includes(c.name.toLowerCase()) || 
               c.name.toLowerCase().includes(suggestedName) ||
               suggestedName.includes(c.slug.replace(/-/g, ' ')) ||
               c.slug.replace(/-/g, ' ').includes(suggestedName)
        );
      }
      if (!matchedCategory) {
        const keywordMap: Record<string, string[]> = {
          'electronics-gadgets': ['electronics', 'marine electronics', 'gps', 'fish finder', 'chartplotter', 'navigation', 'gadget', 'tech'],
          'maintenance-cleaning': ['maintenance', 'cleaning', 'wash', 'wax', 'polish', 'repair'],
          'covers-protection': ['cover', 'protection', 'tarp', 'shield', 'guard'],
          'comfort-convenience': ['comfort', 'convenience', 'accessory', 'storage', 'organizer']
        };
        for (const [slug, keywords] of Object.entries(keywordMap)) {
          if (keywords.some(kw => suggestedName.includes(kw))) {
            matchedCategory = categories.find(c => c.slug === slug);
            break;
          }
        }
      }
      if (matchedCategory) {
        categoryId = matchedCategory.id;
      }
    }

    const validVerticals = (aiResponse.verticals || []).filter(
      (v: string) => VERTICALS.includes(v.toLowerCase())
    ).map((v: string) => v.toLowerCase());

    const validVehicleTypesByVertical: Record<string, string[]> = {};
    if (aiResponse.vehicleTypesByVertical) {
      for (const [vertical, types] of Object.entries(aiResponse.vehicleTypesByVertical)) {
        const v = vertical.toLowerCase();
        if (VERTICALS.includes(v) && validVerticals.includes(v)) {
          const availableTypes = VEHICLE_TYPES_BY_VERTICAL[v] || [];
          const validTypes = (types as string[]).filter(t => 
            availableTypes.some(at => at.toLowerCase() === t.toLowerCase())
          );
          if (validTypes.length > 0) {
            validVehicleTypesByVertical[v] = validTypes.map(t => {
              const match = availableTypes.find(at => at.toLowerCase() === t.toLowerCase());
              return match || t;
            });
          } else {
            validVehicleTypesByVertical[v] = [];
          }
        }
      }
    }

    const allValidAccessoryIds = Object.values(ACCESSORY_CATEGORIES_BY_VERTICAL)
      .flatMap(cats => cats.map(c => c.id));
    const validAccessoryCategories = (aiResponse.accessoryCategories || []).filter(
      (id: string) => allValidAccessoryIds.includes(id)
    );

    return NextResponse.json({
      success: true,
      recommendations: {
        shortName: aiResponse.shortName || null,
        categoryId,
        categoryName: aiResponse.categoryName,
        verticals: validVerticals.length > 0 ? validVerticals : ["rv"],
        vehicleTypesByVertical: validVehicleTypesByVertical,
        accessoryCategories: validAccessoryCategories,
        confidence: aiResponse.confidence || "medium",
        reasoning: aiResponse.reasoning || "AI recommendation"
      }
    });
  } catch (error) {
    console.error("Error in product recommendation:", error);
    return NextResponse.json({
      success: true,
      recommendations: {
        categoryId: null,
        verticals: ["rv"],
        vehicleTypesByVertical: {},
        accessoryCategories: [],
        confidence: "low",
        reasoning: "Error during AI analysis - defaulting to RV"
      }
    });
  }
}
