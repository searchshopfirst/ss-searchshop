import { db } from "./db";
import {
  rvTypes,
  rvTypeAliases,
  rvMakes,
  rvMakeAliases,
  type InsertRvType,
  type InsertRvTypeAlias,
  type InsertRvMake,
  type InsertRvMakeAlias,
} from "@shared/schema";

// Standard RV Types with comprehensive aliases
const RV_TYPES_DATA: Array<{ type: InsertRvType; aliases: string[] }> = [
  {
    type: {
      standardName: "Class A Motorhome",
      displayName: "Class A Motorhome",
      category: "motorhome",
      searchSlug: "class-a-motorhome",
      sortOrder: 1,
    },
    aliases: [
      "Class A",
      "ClassA",
      "CLASS A",
      "class a",
      "Motor Home Class A",
      "Motorhome Class A",
      "Class A Motor Home",
      "Class A Motorhome",
      "A",
      "Class-A",
      "Class A RV",
      "Type A Motorhome",
      "Type A",
    ],
  },
  {
    type: {
      standardName: "Class B Motorhome",
      displayName: "Class B Motorhome",
      category: "motorhome",
      searchSlug: "class-b-motorhome",
      sortOrder: 2,
    },
    aliases: [
      "Class B",
      "ClassB",
      "CLASS B",
      "class b",
      "Motor Home Class B",
      "Motorhome Class B",
      "Class B Motor Home",
      "Class B Motorhome",
      "B",
      "Class-B",
      "Class B RV",
      "Type B Motorhome",
      "Type B",
      "Camper Van",
      "Van Conversion",
      "Class B Van",
    ],
  },
  {
    type: {
      standardName: "Class B+ Motorhome",
      displayName: "Class B+ Motorhome",
      category: "motorhome",
      searchSlug: "class-b-plus-motorhome",
      sortOrder: 3,
    },
    aliases: [
      "Class B+",
      "ClassB+",
      "CLASS B+",
      "class b+",
      "Class B Plus",
      "B+",
      "B Plus",
      "Super B",
    ],
  },
  {
    type: {
      standardName: "Class C Motorhome",
      displayName: "Class C Motorhome",
      category: "motorhome",
      searchSlug: "class-c-motorhome",
      sortOrder: 4,
    },
    aliases: [
      "Class C",
      "ClassC",
      "CLASS C",
      "class c",
      "Motor Home Class C",
      "Motorhome Class C",
      "Class C Motor Home",
      "Class C Motorhome",
      "C",
      "Class-C",
      "Class C RV",
      "Type C Motorhome",
      "Type C",
      "Mini Motorhome",
    ],
  },
  {
    type: {
      standardName: "Travel Trailer",
      displayName: "Travel Trailer",
      category: "towable",
      searchSlug: "travel-trailer",
      sortOrder: 5,
    },
    aliases: [
      "Travel Trailer",
      "TravelTrailer",
      "TRAVEL TRAILER",
      "travel trailer",
      "Trailer",
      "TT",
      "Travel Trailers",
      "Conventional Travel Trailer",
      "Bumper Pull",
      "Bumper Pull Trailer",
      "Tag Along",
    ],
  },
  {
    type: {
      standardName: "Fifth Wheel",
      displayName: "Fifth Wheel",
      category: "towable",
      searchSlug: "fifth-wheel",
      sortOrder: 6,
    },
    aliases: [
      "Fifth Wheel",
      "FifthWheel",
      "FIFTH WHEEL",
      "fifth wheel",
      "5th Wheel",
      "5thwheel",
      "Fifth-Wheel",
      "FW",
      "Fifth Wheels",
      "5th Wheels",
      "Fiver",
    ],
  },
  {
    type: {
      standardName: "Toy Hauler",
      displayName: "Toy Hauler",
      category: "towable",
      searchSlug: "toy-hauler",
      sortOrder: 7,
    },
    aliases: [
      "Toy Hauler",
      "ToyHauler",
      "TOY HAULER",
      "toy hauler",
      "Toy Haulers",
      "TH",
      "Toy-Hauler",
      "Toyhauler",
    ],
  },
  {
    type: {
      standardName: "Pop-Up Camper",
      displayName: "Pop-Up Camper",
      category: "towable",
      searchSlug: "pop-up-camper",
      sortOrder: 8,
    },
    aliases: [
      "Pop-Up Camper",
      "PopUp",
      "POP-UP",
      "pop-up",
      "Pop Up",
      "Popup Camper",
      "Tent Trailer",
      "Folding Camper",
      "Fold Down",
      "Fold-Down Camper",
    ],
  },
  {
    type: {
      standardName: "Truck Camper",
      displayName: "Truck Camper",
      category: "towable",
      searchSlug: "truck-camper",
      sortOrder: 9,
    },
    aliases: [
      "Truck Camper",
      "TruckCamper",
      "TRUCK CAMPER",
      "truck camper",
      "Truck Campers",
      "TC",
      "Slide-In Camper",
      "Slide In",
      "Pickup Camper",
    ],
  },
  {
    type: {
      standardName: "Destination Trailer",
      displayName: "Destination Trailer",
      category: "other",
      searchSlug: "park-model",
      sortOrder: 10,
    },
    aliases: [
      "Destination Trailer",
      "Destination Trailers",
      "Park Model",
      "ParkModel",
      "PARK MODEL",
      "park model",
      "Park Models",
      "PM",
      "Park Trailer",
    ],
  },
  {
    type: {
      standardName: "Teardrop Trailer",
      displayName: "Teardrop Trailer",
      category: "towable",
      searchSlug: "teardrop-trailer",
      sortOrder: 11,
    },
    aliases: [
      "Teardrop Trailer",
      "Teardrop",
      "TEARDROP",
      "teardrop",
      "Tear Drop",
      "Tear-Drop Trailer",
    ],
  },
  {
    type: {
      standardName: "Expandable Trailer",
      displayName: "Expandable Trailer",
      category: "towable",
      searchSlug: "expandable-trailer",
      sortOrder: 12,
    },
    aliases: [
      "Expandable Trailer",
      "Expandable",
      "Hybrid Trailer",
      "Hybrid",
      "Exp",
      "Expandable RV",
    ],
  },
];

// Top RV Manufacturers
const RV_MAKES_DATA: Array<{ make: InsertRvMake; aliases: string[] }> = [
  {
    make: {
      standardName: "Winnebago",
      displayName: "Winnebago",
      searchSlug: "winnebago",
      sortOrder: 1,
    },
    aliases: [
      "Winnebago",
      "WINNEBAGO",
      "winnebago",
      "Winnebago Industries",
      "Winnebago Ind",
    ],
  },
  {
    make: {
      standardName: "Forest River",
      displayName: "Forest River",
      searchSlug: "forest-river",
      sortOrder: 2,
    },
    aliases: [
      "Forest River",
      "ForestRiver",
      "FOREST RIVER",
      "forest river",
      "Forest River Inc",
      "FR",
    ],
  },
  {
    make: {
      standardName: "Thor Motor Coach",
      displayName: "Thor Motor Coach",
      searchSlug: "thor-motor-coach",
      sortOrder: 3,
    },
    aliases: [
      "Thor Motor Coach",
      "Thor",
      "THOR",
      "thor",
      "Thor Motor",
      "Thor Industries",
      "TMC",
    ],
  },
  {
    make: {
      standardName: "Jayco",
      displayName: "Jayco",
      searchSlug: "jayco",
      sortOrder: 4,
    },
    aliases: [
      "Jayco",
      "JAYCO",
      "jayco",
      "Jayco Inc",
    ],
  },
  {
    make: {
      standardName: "Keystone",
      displayName: "Keystone",
      searchSlug: "keystone",
      sortOrder: 5,
    },
    aliases: [
      "Keystone",
      "KEYSTONE",
      "keystone",
      "Keystone RV",
      "Keystone RV Company",
    ],
  },
  {
    make: {
      standardName: "Airstream",
      displayName: "Airstream",
      searchSlug: "airstream",
      sortOrder: 6,
    },
    aliases: [
      "Airstream",
      "AIRSTREAM",
      "airstream",
      "Air Stream",
    ],
  },
  {
    make: {
      standardName: "Grand Design",
      displayName: "Grand Design",
      searchSlug: "grand-design",
      sortOrder: 7,
    },
    aliases: [
      "Grand Design",
      "GrandDesign",
      "GRAND DESIGN",
      "grand design",
      "Grand Design RV",
      "GD",
    ],
  },
  {
    make: {
      standardName: "Coachmen",
      displayName: "Coachmen",
      searchSlug: "coachmen",
      sortOrder: 8,
    },
    aliases: [
      "Coachmen",
      "COACHMEN",
      "coachmen",
      "Coachmen RV",
    ],
  },
  {
    make: {
      standardName: "Dutchmen",
      displayName: "Dutchmen",
      searchSlug: "dutchmen",
      sortOrder: 9,
    },
    aliases: [
      "Dutchmen",
      "DUTCHMEN",
      "dutchmen",
      "Dutchmen RV",
      "Dutch Men",
    ],
  },
  {
    make: {
      standardName: "Newmar",
      displayName: "Newmar",
      searchSlug: "newmar",
      sortOrder: 10,
    },
    aliases: [
      "Newmar",
      "NEWMAR",
      "newmar",
      "Newmar Corporation",
      "New Mar",
    ],
  },
  {
    make: {
      standardName: "Tiffin",
      displayName: "Tiffin",
      searchSlug: "tiffin",
      sortOrder: 11,
    },
    aliases: [
      "Tiffin",
      "TIFFIN",
      "tiffin",
      "Tiffin Motorhomes",
      "Tiffin Motor Homes",
    ],
  },
  {
    make: {
      standardName: "Heartland",
      displayName: "Heartland",
      searchSlug: "heartland",
      sortOrder: 12,
    },
    aliases: [
      "Heartland",
      "HEARTLAND",
      "heartland",
      "Heartland RV",
    ],
  },
  {
    make: {
      standardName: "Crossroads",
      displayName: "Crossroads",
      searchSlug: "crossroads",
      sortOrder: 13,
    },
    aliases: [
      "Crossroads",
      "CROSSROADS",
      "crossroads",
      "Crossroads RV",
      "Cross Roads",
    ],
  },
  {
    make: {
      standardName: "KZ",
      displayName: "KZ",
      searchSlug: "kz",
      sortOrder: 14,
    },
    aliases: [
      "KZ",
      "kz",
      "KZ RV",
      "K-Z",
      "KZ Inc",
    ],
  },
  {
    make: {
      standardName: "Prime Time",
      displayName: "Prime Time",
      searchSlug: "prime-time",
      sortOrder: 15,
    },
    aliases: [
      "Prime Time",
      "PrimeTime",
      "PRIME TIME",
      "primetime",
      "Prime Time Manufacturing",
      "PT",
    ],
  },
];

async function seedNormalization() {
  console.log("Starting normalization data seeding...");

  try {
    // Seed RV Types
    console.log("Seeding RV types...");
    for (const { type, aliases } of RV_TYPES_DATA) {
      const [insertedType] = await db.insert(rvTypes).values(type).returning();
      console.log(`  ✓ Created type: ${type.standardName}`);

      // Seed aliases for this type
      for (const aliasText of aliases) {
        await db.insert(rvTypeAliases).values({
          rvTypeId: insertedType.id,
          aliasText: aliasText,
          source: "system",
        });
      }
      console.log(`    Added ${aliases.length} aliases`);
    }

    // Seed RV Makes
    console.log("\nSeeding RV makes...");
    for (const { make, aliases } of RV_MAKES_DATA) {
      const [insertedMake] = await db.insert(rvMakes).values(make).returning();
      console.log(`  ✓ Created make: ${make.standardName}`);

      // Seed aliases for this make
      for (const aliasText of aliases) {
        await db.insert(rvMakeAliases).values({
          rvMakeId: insertedMake.id,
          aliasText: aliasText,
          source: "system",
        });
      }
      console.log(`    Added ${aliases.length} aliases`);
    }

    console.log("\n✅ Normalization data seeding completed successfully!");
    console.log(`   - ${RV_TYPES_DATA.length} RV types created`);
    console.log(`   - ${RV_MAKES_DATA.length} RV makes created`);
  } catch (error) {
    console.error("Error seeding normalization data:", error);
    throw error;
  }
}

// Run the seed function
seedNormalization().then(() => {
  console.log("Seed script finished");
  process.exit(0);
}).catch((error) => {
  console.error("Seed script failed:", error);
  process.exit(1);
});
