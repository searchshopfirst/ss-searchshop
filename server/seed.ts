import { db } from "./db";
import { users, dealers, vehicles, leads } from "@shared/schema";
import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;

async function seed() {
  console.log("🌱 Starting database seed...");

  try {
    // Create admin user
    const hashedPassword = await bcrypt.hash("admin123", SALT_ROUNDS);
    const [adminUser] = await db.insert(users).values({
      username: "admin",
      email: "admin@searchshop.com",
      password: hashedPassword,
      role: "admin",
    }).returning();
    console.log("✅ Created admin user");

    // Create dealers
    const dealerData = [
      {
        name: "Sunshine RV World",
        description: "Florida's premier RV dealer with over 30 years of experience",
        phone: "(407) 555-0100",
        email: "sales@sunshinerv.com",
        address: "1234 Highway 192",
        city: "Orlando",
        state: "FL",
        zipcode: "32819",
        website: "https://sunshinerv.com",
        rating: "4.8",
        reviewCount: 247,
      },
      {
        name: "Tampa Bay RV Center",
        description: "Your trusted RV partner in Tampa Bay",
        phone: "(813) 555-0200",
        email: "info@tampabayrv.com",
        address: "5678 Dale Mabry Hwy",
        city: "Tampa",
        state: "FL",
        zipcode: "33614",
        website: "https://tampabayrv.com",
        rating: "4.6",
        reviewCount: 189,
      },
      {
        name: "Miami Luxury RVs",
        description: "Specializing in luxury Class A motorhomes",
        phone: "(305) 555-0300",
        email: "sales@miamiluxuryrv.com",
        address: "9012 NW 37th Ave",
        city: "Miami",
        state: "FL",
        zipcode: "33147",
        website: "https://miamiluxuryrv.com",
        rating: "4.9",
        reviewCount: 312,
      },
    ];

    const createdDealers = await db.insert(dealers).values(dealerData).returning();
    console.log(`✅ Created ${createdDealers.length} dealers`);

    // Create dealer users
    for (const dealer of createdDealers) {
      const dealerPassword = await bcrypt.hash("dealer123", SALT_ROUNDS);
      await db.insert(users).values({
        username: `${dealer.name.toLowerCase().replace(/\s+/g, '_')}_user`,
        email: `user@${dealer.email.split('@')[1]}`,
        password: dealerPassword,
        role: "dealer_user",
        dealerId: dealer.id,
      });
    }
    console.log("✅ Created dealer users");

    // Create vehicles
    const vehicleData = [
      // Sunshine RV World vehicles
      {
        dealerId: createdDealers[0].id,
        title: "2023 Winnebago Revel 44E",
        year: 2023,
        make: "Winnebago",
        model: "Revel 44E",
        type: "Class B",
        condition: "used",
        price: "179900.00",
        mileage: 12500,
        length: 21,
        sleeps: 2,
        fuelType: "diesel",
        engine: "3.0L V6 Turbo Diesel",
        transmission: "Automatic",
        location: "Orlando, FL",
        description: "Adventure-ready Class B motorhome with 4x4 capability. Perfect for off-grid camping.",
        features: ["Solar Panels", "4WD", "Lithium Battery", "Bike Rack", "Outdoor Shower"],
        imageUrls: ["https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=800&h=600&fit=crop"],
        featured: true,
        homeDelivery: true,
        views: 342,
        saves: 28,
      },
      {
        dealerId: createdDealers[0].id,
        title: "2024 Airstream Classic 33FB",
        year: 2024,
        make: "Airstream",
        model: "Classic 33FB",
        type: "Travel Trailer",
        condition: "new",
        price: "205000.00",
        mileage: 0,
        length: 33,
        sleeps: 6,
        fuelType: "N/A",
        location: "Orlando, FL",
        description: "Iconic aluminum travel trailer with modern amenities and timeless design.",
        features: ["Dual AC", "Solar Prep", "King Bed", "Full Kitchen", "Smart TV"],
        imageUrls: ["https://images.unsplash.com/photo-1464219789935-c2d9d9aba644?w=800&h=600&fit=crop"],
        featured: true,
        homeDelivery: true,
        views: 523,
        saves: 45,
      },
      // Tampa Bay RV Center vehicles
      {
        dealerId: createdDealers[1].id,
        title: "2022 Thor Motor Coach Aria 3901",
        year: 2022,
        make: "Thor Motor Coach",
        model: "Aria 3901",
        type: "Class A",
        condition: "used",
        price: "289900.00",
        mileage: 18200,
        length: 39,
        sleeps: 4,
        fuelType: "diesel",
        engine: "Cummins ISL 400HP",
        transmission: "Allison 6-Speed",
        location: "Tampa, FL",
        description: "Luxury Class A diesel pusher with residential features throughout.",
        features: ["Washer/Dryer", "Residential Fridge", "King Bed", "Fireplace", "Dual Pane Windows"],
        imageUrls: ["https://images.unsplash.com/photo-1527786356703-4b100091cd2c?w=800&h=600&fit=crop"],
        featured: true,
        homeDelivery: false,
        views: 678,
        saves: 52,
      },
      {
        dealerId: createdDealers[1].id,
        title: "2023 Grand Design Reflection 303RLS",
        year: 2023,
        make: "Grand Design",
        model: "Reflection 303RLS",
        type: "Fifth Wheel",
        condition: "used",
        price: "68500.00",
        mileage: 0,
        length: 35,
        sleeps: 4,
        fuelType: "N/A",
        location: "Tampa, FL",
        description: "Spacious fifth wheel with rear living layout and high-end finishes.",
        features: ["Tri-Fold Sofa", "Theater Seats", "Fireplace", "Two AC Units", "Auto Leveling"],
        imageUrls: ["https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=800&h=600&fit=crop"],
        featured: false,
        homeDelivery: true,
        views: 234,
        saves: 19,
      },
      // Miami Luxury RVs vehicles
      {
        dealerId: createdDealers[2].id,
        title: "2024 Newmar King Aire 4553",
        year: 2024,
        make: "Newmar",
        model: "King Aire 4553",
        type: "Class A",
        condition: "new",
        price: "725000.00",
        mileage: 150,
        length: 45,
        sleeps: 4,
        fuelType: "diesel",
        engine: "Cummins X15 605HP",
        transmission: "Allison 4000",
        location: "Miami, FL",
        description: "Ultra-luxury Class A motorhome with premium finishes and cutting-edge technology.",
        features: ["Central Vacuum", "Aqua-Hot", "Tile Floors", "King Bed", "Full Body Paint"],
        imageUrls: ["https://images.unsplash.com/photo-1464219789935-c2d9d9aba644?w=800&h=600&fit=crop"],
        featured: true,
        homeDelivery: true,
        views: 892,
        saves: 67,
      },
      {
        dealerId: createdDealers[2].id,
        title: "2023 Tiffin Allegro Bus 45OPP",
        year: 2023,
        make: "Tiffin",
        model: "Allegro Bus 45OPP",
        type: "Class A",
        condition: "used",
        price: "549900.00",
        mileage: 8900,
        length: 45,
        sleeps: 4,
        fuelType: "diesel",
        engine: "Cummins ISX12 500HP",
        transmission: "Allison 3000",
        location: "Miami, FL",
        description: "Premium Class A diesel pusher with open road chassis and luxury appointments.",
        features: ["Tag Axle", "Fireplace", "Washer/Dryer", "Central Vacuum", "Porcelain Tile"],
        imageUrls: ["https://images.unsplash.com/photo-1527786356703-4b100091cd2c?w=800&h=600&fit=crop"],
        featured: false,
        homeDelivery: true,
        views: 445,
        saves: 34,
      },
      {
        dealerId: createdDealers[0].id,
        title: "2024 Forest River Cherokee Arctic Wolf 3660SUITE",
        year: 2024,
        make: "Forest River",
        model: "Cherokee Arctic Wolf 3660SUITE",
        type: "Fifth Wheel",
        condition: "new",
        price: "89900.00",
        mileage: 0,
        length: 40,
        sleeps: 6,
        fuelType: "N/A",
        location: "Orlando, FL",
        description: "Four-season fifth wheel with Arctic package and mid-bunk floor plan.",
        features: ["Heated Tanks", "Dual Pane Windows", "Mid-Bunk", "Island Kitchen", "Outdoor Kitchen"],
        imageUrls: ["https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?w=800&h=600&fit=crop"],
        featured: false,
        homeDelivery: true,
        views: 312,
        saves: 22,
      },
      {
        dealerId: createdDealers[1].id,
        title: "2022 Coachmen Catalina Legacy 323BHDSCK",
        year: 2022,
        make: "Coachmen",
        model: "Catalina Legacy 323BHDSCK",
        type: "Travel Trailer",
        condition: "used",
        price: "42500.00",
        mileage: 0,
        length: 37,
        sleeps: 8,
        fuelType: "N/A",
        location: "Tampa, FL",
        description: "Family-friendly travel trailer with bunkhouse and outdoor kitchen.",
        features: ["Double Bunks", "Outdoor Kitchen", "Power Awning", "Dual Entry", "Solid Steps"],
        imageUrls: ["https://images.unsplash.com/photo-1464219789935-c2d9d9aba644?w=800&h=600&fit=crop"],
        featured: false,
        homeDelivery: false,
        views: 189,
        saves: 14,
      },
    ];

    const createdVehicles = await db.insert(vehicles).values(vehicleData).returning();
    console.log(`✅ Created ${createdVehicles.length} vehicles`);

    // Create sample leads
    const leadData = [
      {
        vehicleId: createdVehicles[0].id,
        dealerId: createdDealers[0].id,
        name: "John Smith",
        email: "john.smith@example.com",
        phone: "(555) 123-4567",
        message: "Interested in scheduling a test drive this weekend",
        status: "new" as const,
        leadType: "test_drive",
      },
      {
        vehicleId: createdVehicles[1].id,
        dealerId: createdDealers[0].id,
        name: "Sarah Johnson",
        email: "sarah.j@example.com",
        phone: "(555) 234-5678",
        message: "Would like more information about financing options",
        status: "contacted" as const,
        leadType: "financing",
      },
      {
        vehicleId: createdVehicles[2].id,
        dealerId: createdDealers[1].id,
        name: "Michael Brown",
        email: "m.brown@example.com",
        phone: "(555) 345-6789",
        message: "Have a 2018 Class A to trade in",
        status: "qualified" as const,
        leadType: "trade_in",
      },
      {
        vehicleId: createdVehicles[3].id,
        dealerId: createdDealers[1].id,
        name: "Emily Davis",
        email: "emily.davis@example.com",
        message: "Please send more details and photos",
        status: "new" as const,
        leadType: "request_info",
      },
      {
        vehicleId: createdVehicles[4].id,
        dealerId: createdDealers[2].id,
        name: "Robert Wilson",
        email: "r.wilson@example.com",
        phone: "(555) 456-7890",
        message: "Interested in scheduling a private showing",
        status: "new" as const,
        leadType: "schedule_visit",
      },
      {
        vehicleId: createdVehicles[5].id,
        dealerId: createdDealers[2].id,
        name: "Lisa Martinez",
        email: "lisa.m@example.com",
        phone: "(555) 567-8901",
        message: "Looking for delivery options to Georgia",
        status: "contacted" as const,
        leadType: "request_info",
      },
      {
        vehicleId: createdVehicles[0].id,
        dealerId: createdDealers[0].id,
        name: "David Taylor",
        email: "d.taylor@example.com",
        phone: "(555) 678-9012",
        message: "Can you hold this unit until next week?",
        status: "qualified" as const,
        leadType: "request_info",
      },
      {
        vehicleId: createdVehicles[6].id,
        dealerId: createdDealers[0].id,
        name: "Jennifer Anderson",
        email: "j.anderson@example.com",
        message: "Is this still available? Very interested!",
        status: "new" as const,
        leadType: "request_info",
      },
      {
        vehicleId: createdVehicles[7].id,
        dealerId: createdDealers[1].id,
        name: "Christopher Lee",
        email: "chris.lee@example.com",
        phone: "(555) 789-0123",
        message: "What's your best price on this unit?",
        status: "contacted" as const,
        leadType: "request_info",
      },
      {
        vehicleId: createdVehicles[4].id,
        dealerId: createdDealers[2].id,
        name: "Amanda White",
        email: "amanda.w@example.com",
        phone: "(555) 890-1234",
        message: "Need financing pre-approval information",
        status: "converted" as const,
        leadType: "financing",
      },
    ];

    const createdLeads = await db.insert(leads).values(leadData).returning();
    console.log(`✅ Created ${createdLeads.length} leads`);

    console.log("\n✨ Database seeded successfully!");
    console.log("\n📊 Summary:");
    console.log(`   - Users: ${createdDealers.length + 1} (1 admin + ${createdDealers.length} dealer users)`);
    console.log(`   - Dealers: ${createdDealers.length}`);
    console.log(`   - Vehicles: ${createdVehicles.length}`);
    console.log(`   - Leads: ${createdLeads.length}`);
    console.log("\n🔑 Login credentials:");
    console.log("   Admin: admin@searchshop.com / admin123");
    console.log("   Dealer users: Use dealer email with password: dealer123");

  } catch (error) {
    console.error("❌ Error seeding database:", error);
    throw error;
  }
}

// Run seed
seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
