import { ShoppingBag, Wrench, Zap, Shield, Cable, Anchor, Compass, Settings, Fish, Umbrella, Car, Smartphone, Gauge, AlertTriangle, Package, Shirt, Cog, Briefcase, Eye, Armchair, Hammer, Mountain, Box, Users, Thermometer, Disc, Rocket, Truck, Heart } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface AccessorySubCategory {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  examples: string[];
  image?: string;
}

export interface VerticalAccessories {
  verticalId: string;
  verticalName: string;
  verticalPlural: string;
  tagline: string;
  description: string;
  heroImage: string;
  subCategories: AccessorySubCategory[];
}

export const accessoriesConfig: Record<string, VerticalAccessories> = {
  rv: {
    verticalId: "rv",
    verticalName: "RV",
    verticalPlural: "RVs",
    tagline: "Upgrade Your Home on Wheels",
    description: "From solar panels to leveling systems, find everything you need to enhance your RV lifestyle. Shop trusted brands for exterior upgrades, interior comfort, power solutions, and more.",
    heroImage: "/rv-accessories-hero.jpg",
    subCategories: [
      {
        id: "exterior-upgrades",
        name: "Exterior Upgrades",
        description: "Awnings, leveling systems, storage solutions, and external enhancements",
        icon: Umbrella,
        examples: ["Awnings", "Leveling systems", "Storage solutions", "Bike racks", "Ladder covers"],
        image: "/api/stock-image/rv_awning_leveling_s_2cbd90c6.jpg",
      },
      {
        id: "interior-comfort",
        name: "Interior Comfort",
        description: "Bedding, organizers, appliances, and comfort accessories",
        icon: Armchair,
        examples: ["Bedding", "Organizers", "Portable appliances", "Fans", "Lighting"],
        image: "/api/stock-image/rv_interior_cozy_bed_d736ff7e.jpg",
      },
      {
        id: "power-offgrid",
        name: "Power & Off-Grid",
        description: "Solar panels, batteries, generators, and power management",
        icon: Zap,
        examples: ["Solar panels", "Batteries", "Generators", "Inverters", "Shore power adapters"],
        image: "/api/stock-image/rv_solar_panels_roof_03d36872.jpg",
      },
      {
        id: "safety-maintenance",
        name: "Safety & Maintenance",
        description: "Monitors, tools, cleaners, and safety equipment",
        icon: Shield,
        examples: ["Tire monitors", "Tool kits", "RV cleaners", "Fire extinguishers", "First aid kits"],
        image: "/api/stock-image/rv_maintenance_safet_7802d865.jpg",
      },
      {
        id: "towing-mobility",
        name: "Towing & Mobility",
        description: "Hitches, brake controllers, mirrors, and towing accessories",
        icon: Cable,
        examples: ["Hitches", "Brake controllers", "Towing mirrors", "Weight distribution", "Sway control"],
        image: "/api/stock-image/rv_towing_trailer_hi_6cae6b2f.jpg",
      },
    ],
  },
  boat: {
    verticalId: "boat",
    verticalName: "Boat",
    verticalPlural: "Boats",
    tagline: "Gear Up for the Water",
    description: "Essential marine accessories from safety gear to electronics. Find top-rated equipment for navigation, fishing, comfort, and performance.",
    heroImage: "/boat-accessories-hero.jpg",
    subCategories: [
      {
        id: "on-deck-essentials",
        name: "On-Deck Essentials",
        description: "Life jackets, dock lines, fenders, and deck accessories",
        icon: Anchor,
        examples: ["Life jackets", "Dock lines", "Fenders", "Anchors", "Boat hooks"],
        image: "/api/stock-image/boat_life_jacket_doc_23d3c912.jpg",
      },
      {
        id: "electronics-navigation",
        name: "Electronics & Navigation",
        description: "Chartplotters, fish finders, VHF radios, and marine electronics",
        icon: Compass,
        examples: ["Chartplotters", "Fish finders", "VHF radios", "GPS units", "Marine stereos"],
        image: "/api/stock-image/boat_electronics_cha_b6c893b6.jpg",
      },
      {
        id: "engine-performance",
        name: "Engine & Performance",
        description: "Propellers, trim tabs, fuel systems, and engine accessories",
        icon: Settings,
        examples: ["Propellers", "Trim tabs", "Fuel filters", "Oil", "Engine covers"],
        image: "/api/stock-image/boat_engine_outboard_f3f64b82.jpg",
      },
      {
        id: "fishing-gear",
        name: "Fishing Gear",
        description: "Rod holders, tackle storage, live wells, and fishing equipment",
        icon: Fish,
        examples: ["Rod holders", "Tackle storage", "Live wells", "Fishing seats", "Downriggers"],
        image: "/api/stock-image/fishing_boat_rod_hol_38af249a.jpg",
      },
      {
        id: "comfort-covers",
        name: "Comfort & Covers",
        description: "Bimini tops, seat covers, upholstery care, and comfort items",
        icon: Umbrella,
        examples: ["Bimini tops", "Seat covers", "Boat covers", "Cushions", "Cleaning supplies"],
        image: "/api/stock-image/boat_bimini_top_cove_93e3db4c.jpg",
      },
    ],
  },
  auto: {
    verticalId: "auto",
    verticalName: "Auto",
    verticalPlural: "Autos",
    tagline: "Customize Your Ride",
    description: "From protection to performance, discover accessories that enhance your driving experience. Shop interior tech, exterior protection, cargo solutions, and more.",
    heroImage: "/auto-accessories-hero.jpg",
    subCategories: [
      {
        id: "exterior-protection",
        name: "Exterior Protection",
        description: "Ceramic coatings, car covers, paint protection, and exterior care",
        icon: Shield,
        examples: ["Ceramic coatings", "Car covers", "Paint protection film", "Mud flaps", "Door guards"],
        image: "/api/stock-image/car_ceramic_coating__2264efc7.jpg",
      },
      {
        id: "interior-tech",
        name: "Interior Tech",
        description: "Dash cams, phone mounts, infotainment, and tech accessories",
        icon: Smartphone,
        examples: ["Dash cams", "Phone mounts", "Bluetooth adapters", "Seat covers", "Floor mats"],
        image: "/api/stock-image/car_dash_cam_phone_m_98ab66a3.jpg",
      },
      {
        id: "performance-handling",
        name: "Performance & Handling",
        description: "Tires, suspension, air intakes, and performance parts",
        icon: Gauge,
        examples: ["Tires", "Suspension kits", "Air intakes", "Exhaust tips", "Brake pads"],
        image: "/api/stock-image/car_performance_tire_7ada36a4.jpg",
      },
      {
        id: "safety-emergency",
        name: "Safety & Emergency",
        description: "Jump starters, roadside kits, first aid, and safety equipment",
        icon: AlertTriangle,
        examples: ["Jump starters", "Roadside kits", "First aid kits", "Reflective triangles", "Fire extinguishers"],
        image: "/api/stock-image/car_emergency_kit_ju_5cd7a6c2.jpg",
      },
      {
        id: "cargo-organization",
        name: "Cargo & Organization",
        description: "Roof racks, storage bins, cargo nets, and organization solutions",
        icon: Package,
        examples: ["Roof racks", "Storage bins", "Cargo nets", "Trunk organizers", "Cargo carriers"],
        image: "/api/stock-image/car_roof_rack_cargo__7e6fd175.jpg",
      },
    ],
  },
  cycle: {
    verticalId: "cycle",
    verticalName: "Motorcycle",
    verticalPlural: "Motorcycles",
    tagline: "Ride in Style & Safety",
    description: "Essential gear for every rider. From helmets and jackets to performance parts and luggage, find quality accessories from trusted brands.",
    heroImage: "/cycle-accessories-hero.jpg",
    subCategories: [
      {
        id: "riding-gear",
        name: "Riding Gear",
        description: "Helmets, jackets, gloves, boots, and protective apparel",
        icon: Shirt,
        examples: ["Helmets", "Jackets", "Gloves", "Boots", "Riding pants"],
        image: "/api/stock-image/motorcycle_helmet_ja_e37ea80a.jpg",
      },
      {
        id: "performance-parts",
        name: "Performance Parts",
        description: "Exhausts, ECU tuners, air filters, and performance upgrades",
        icon: Cog,
        examples: ["Exhaust systems", "ECU tuners", "Air filters", "Fuel controllers", "Suspension"],
        image: "/api/stock-image/motorcycle_exhaust_p_364b6459.jpg",
      },
      {
        id: "luggage-touring",
        name: "Luggage & Touring",
        description: "Saddlebags, tank bags, tail bags, and touring accessories",
        icon: Briefcase,
        examples: ["Saddlebags", "Tank bags", "Tail bags", "Top cases", "Luggage racks"],
        image: "/api/stock-image/motorcycle_saddlebag_e85d88e2.jpg",
      },
      {
        id: "maintenance-care",
        name: "Maintenance & Care",
        description: "Stands, cleaners, chain tools, and maintenance supplies",
        icon: Wrench,
        examples: ["Motorcycle stands", "Cleaners", "Chain tools", "Oil", "Battery chargers"],
        image: "/api/stock-image/motorcycle_maintenan_a5df8ad6.jpg",
      },
      {
        id: "safety-visibility",
        name: "Safety & Visibility",
        description: "LED lighting, crash bars, mirrors, and visibility accessories",
        icon: Eye,
        examples: ["LED lights", "Crash bars", "Mirrors", "Reflective gear", "Horns"],
        image: "/api/stock-image/motorcycle_led_light_4332fa3d.jpg",
      },
    ],
  },
  atv: {
    verticalId: "atv",
    verticalName: "ATV",
    verticalPlural: "ATVs",
    tagline: "Conquer Any Terrain",
    description: "Tough accessories for off-road adventures. From protection and utility gear to trail performance upgrades, outfit your ATV for work or play.",
    heroImage: "/atv-accessories-hero.jpg",
    subCategories: [
      {
        id: "protection-armor",
        name: "Protection & Armor",
        description: "Skid plates, bumpers, hand guards, and protective gear",
        icon: Shield,
        examples: ["Skid plates", "Bumpers", "Hand guards", "A-arm guards", "Nerf bars"],
        image: "/api/stock-image/atv_skid_plate_bumpe_be5a9e03.jpg",
      },
      {
        id: "utility-work",
        name: "Utility & Work",
        description: "Plows, winches, sprayers, and work accessories",
        icon: Hammer,
        examples: ["Snow plows", "Winches", "Sprayers", "Spreaders", "Tow straps"],
        image: "/api/stock-image/atv_winch_snow_plow__89dfa47f.jpg",
      },
      {
        id: "trail-performance",
        name: "Trail Performance",
        description: "Tires, suspension kits, clutch upgrades, and performance parts",
        icon: Mountain,
        examples: ["Tires", "Suspension kits", "Clutch kits", "Exhaust", "Snorkels"],
        image: "/api/stock-image/atv_tires_off_road_m_b9962581.jpg",
      },
      {
        id: "storage-racks",
        name: "Storage & Racks",
        description: "Cargo boxes, gun/bow mounts, and storage solutions",
        icon: Box,
        examples: ["Cargo boxes", "Gun mounts", "Bow mounts", "Racks", "Bags"],
        image: "/api/stock-image/atv_cargo_box_storag_8ef72e34.jpg",
      },
      {
        id: "safety-rider-gear",
        name: "Safety & Rider Gear",
        description: "Helmets, goggles, communication systems, and rider equipment",
        icon: Users,
        examples: ["Helmets", "Goggles", "Communication systems", "Gloves", "Protective apparel"],
        image: "/api/stock-image/atv_helmet_goggles_s_60f6b3f6.jpg",
      },
    ],
  },
  snowmobile: {
    verticalId: "snowmobile",
    verticalName: "Snowmobile",
    verticalPlural: "Snowmobiles",
    tagline: "Winter Adventure Awaits",
    description: "Cold-weather essentials for serious sledders. From heated gear to track upgrades, find accessories that keep you warm and your sled performing.",
    heroImage: "/snowmobile-accessories-hero.jpg",
    subCategories: [
      {
        id: "winter-riding-gear",
        name: "Winter Riding Gear",
        description: "Helmets, heated apparel, balaclavas, and cold-weather gear",
        icon: Thermometer,
        examples: ["Heated helmets", "Heated jackets", "Balaclavas", "Heated gloves", "Boots"],
        image: "/api/stock-image/snowmobile_heated_ge_8db59e64.jpg",
      },
      {
        id: "track-suspension",
        name: "Track & Suspension",
        description: "Studs, shocks, skis, and handling upgrades",
        icon: Disc,
        examples: ["Track studs", "Shocks", "Skis", "Springs", "Carbides"],
        image: "/api/stock-image/snowmobile_track_stu_b9dae4b1.jpg",
      },
      {
        id: "performance-upgrades",
        name: "Performance Upgrades",
        description: "Clutch kits, exhaust systems, and engine performance parts",
        icon: Rocket,
        examples: ["Clutch kits", "Exhaust systems", "Air filters", "Fuel controllers", "Turbo kits"],
        image: "/api/stock-image/snowmobile_engine_pe_c2dd7d88.jpg",
      },
      {
        id: "storage-transport",
        name: "Storage & Transport",
        description: "Trailer accessories, covers, sleds, and transport solutions",
        icon: Truck,
        examples: ["Trailer accessories", "Sled covers", "Tow sleds", "Ramps", "Tie-downs"],
        image: "/api/stock-image/snowmobile_trailer_t_f6febd54.jpg",
      },
      {
        id: "safety-rescue",
        name: "Safety & Rescue",
        description: "Avalanche gear, GPS beacons, tow ropes, and safety equipment",
        icon: Heart,
        examples: ["Avalanche beacons", "GPS trackers", "Tow ropes", "Emergency kits", "Communication devices"],
        image: "/api/stock-image/avalanche_safety_res_1d161c70.jpg",
      },
    ],
  },
};

export const getAccessoriesConfig = (verticalId: string): VerticalAccessories | undefined => {
  return accessoriesConfig[verticalId.toLowerCase()];
};

export const getAllAccessoriesConfigs = (): VerticalAccessories[] => {
  return Object.values(accessoriesConfig);
};
