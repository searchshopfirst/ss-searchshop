/**
 * Multi-Vertical Configuration System
 * 
 * This file defines all vertical-specific content, SEO, and taxonomy data.
 * Adding a new vertical is as simple as adding a new config object here.
 */

export type VerticalSlug = 'rv' | 'boat' | 'cycle' | 'atv' | 'auto' | 'snowmobile';

export interface VerticalCategory {
  id: string;
  title: string;
  description: string;
  slug: string;
}

export interface VerticalConfig {
  slug: VerticalSlug;
  name: string;
  plural: string;
  icon: string; // For navigation
  
  // SEO Configuration
  seo: {
    home: {
      title: string;
      description: string;
      keywords: string[];
    };
    search: {
      title: string;
      description: string;
      keywords: string[];
    };
    vehicleDetail: {
      titleTemplate: string; // e.g., "{year} {make} {model} for Sale | {vertical}"
      descriptionTemplate: string;
    };
  };
  
  // Hero Content
  hero: {
    headline: string;
    subheadline: string;
    searchPlaceholder: string;
    backgroundImage: string; // Hero background image path
  };
  
  // Categories/Taxonomy
  categories: VerticalCategory[];
  
  // Content Snippets
  content: {
    browseHeadline: string;
    exploreIntro: string;
    buyersGuideIntro: string;
  };
  
  // Feature Flags
  features: {
    vehiscore: boolean; // RV has this, others might not initially
    financing: boolean;
    pricingTools: boolean;
    comparison: boolean;
  };
}

// ============================================================================
// VERTICAL CONFIGURATIONS
// ============================================================================

export const VERTICALS: Record<VerticalSlug, VerticalConfig> = {
  // ========== RV VERTICAL ==========
  rv: {
    slug: 'rv',
    name: 'RV',
    plural: 'RVs',
    icon: '🚐',
    
    seo: {
      home: {
        title: 'RVs for Sale - Motorhomes, Travel Trailers, Fifth Wheels & More',
        description: 'Find your perfect RV from thousands of listings nationwide. Browse Class A motorhomes, travel trailers, fifth wheels, and more. Compare prices, get financing, and connect with dealers.',
        keywords: ['rv for sale', 'motorhome for sale', 'travel trailer', 'fifth wheel', 'class a rv', 'class b rv', 'class c rv', 'used rv', 'new rv'],
      },
      search: {
        title: 'Search RVs for Sale - Find Motorhomes & Travel Trailers Near You',
        description: 'Search thousands of RVs for sale nationwide. Filter by type, price, location, and features. Find Class A motorhomes, travel trailers, fifth wheels, and more from trusted dealers.',
        keywords: ['search rvs', 'find rv', 'rv listings', 'rv marketplace', 'rv inventory'],
      },
      vehicleDetail: {
        titleTemplate: '{year} {make} {model} for Sale - {price} | RV Marketplace',
        descriptionTemplate: '{year} {make} {model} for sale. {length} with {sleeps} sleeping capacity. View photos, specs, and dealer info. Get financing and schedule a tour today.',
      },
    },
    
    hero: {
      headline: 'Find the RV That Fits Your Journey',
      subheadline: 'Explore motorhomes, travel trailers, and campers from dealers you can trust',
      searchPlaceholder: 'Search by make, model, or type...',
      backgroundImage: 'https://ik.imagekit.io/searchshop/rv-types/tr:w-2400,q-90,f-jpg/skyway-camping-hero.jpg',
    },
    
    categories: [
      {
        id: 'motorized',
        title: 'Motorized RVs',
        description: 'Self-contained motorhomes including Class A, B, and C',
        slug: 'motorized',
      },
      {
        id: 'towable',
        title: 'Towable RVs',
        description: 'Travel trailers, fifth wheels, and toy haulers',
        slug: 'towable',
      },
      {
        id: 'park-model',
        title: 'Park Models',
        description: 'Luxury park model RVs for extended stays',
        slug: 'park-model',
      },
    ],
    
    content: {
      browseHeadline: 'Browse RVs by Type',
      exploreIntro: 'Discover the perfect RV for your adventure. From compact camper vans to luxurious Class A motorhomes, explore our comprehensive guide to RV types and find the one that fits your lifestyle.',
      buyersGuideIntro: 'New to RV shopping? Our buyer\'s guide helps you choose the right RV, understand financing, and navigate warranties.',
    },
    
    features: {
      vehiscore: true,
      financing: true,
      pricingTools: true,
      comparison: true,
    },
  },

  // ========== BOAT VERTICAL (includes PWCs) ==========
  boat: {
    slug: 'boat',
    name: 'Boat',
    plural: 'Boats & PWCs',
    icon: '⛵',
    
    seo: {
      home: {
        title: 'Boats & PWCs for Sale - Bass Boats, Jet Skis, Pontoons, Yachts & More',
        description: 'Find your dream boat or PWC from thousands of listings nationwide. Browse bass boats, jet skis, pontoons, sailboats, yachts, and more. Compare prices, get financing, and connect with dealers.',
        keywords: ['boat for sale', 'pwc for sale', 'jet ski for sale', 'bass boat', 'pontoon boat', 'sailboat', 'yacht', 'waverunner', 'sea-doo', 'fishing boat', 'used boat', 'new boat'],
      },
      search: {
        title: 'Search Boats & PWCs for Sale - Find Boats, Jet Skis & More Near You',
        description: 'Search thousands of boats and personal watercraft for sale nationwide. Filter by type, price, location, and features. Find bass boats, jet skis, pontoons, sailboats, and more from trusted dealers.',
        keywords: ['search boats', 'search pwc', 'find boat', 'find jet ski', 'boat listings', 'pwc listings', 'boat marketplace'],
      },
      vehicleDetail: {
        titleTemplate: '{year} {make} {model} for Sale - {price}',
        descriptionTemplate: '{year} {make} {model} for sale. {length} with {engine}. View photos, specs, and dealer info. Get financing and schedule a tour today.',
      },
    },
    
    hero: {
      headline: 'Set Sail on Your Next Adventure',
      subheadline: 'From fishing boats to luxury yachts, find your perfect vessel from trusted dealers',
      searchPlaceholder: 'Search by make, model, or type...',
      backgroundImage: 'https://images.unsplash.com/photo-1540946485063-a40da27545f8?w=1800&q=80', // Boat on water
    },
    
    categories: [
      {
        id: 'bass-boats',
        title: 'Bass Boats',
        description: 'High-performance fishing boats for bass fishing',
        slug: 'bass-boats',
      },
      {
        id: 'pontoon',
        title: 'Pontoon Boats',
        description: 'Versatile flat-deck boats perfect for family cruising',
        slug: 'pontoon',
      },
      {
        id: 'pwc',
        title: 'PWC',
        description: 'Jet Skis, WaveRunners, and Sea-Doos for high-speed water fun',
        slug: 'pwc',
      },
      {
        id: 'sailboat',
        title: 'Sailboats',
        description: 'Wind-powered boats from dinghies to ocean cruisers',
        slug: 'sailboat',
      },
      {
        id: 'yacht',
        title: 'Yachts',
        description: 'Luxury motor yachts and sailing yachts',
        slug: 'yacht',
      },
      {
        id: 'bowrider',
        title: 'Bowrider Boats',
        description: 'Open bow boats for day cruising and water sports',
        slug: 'bowrider',
      },
    ],
    
    content: {
      browseHeadline: 'Browse Boats & PWCs by Type',
      exploreIntro: 'Discover the perfect boat or personal watercraft for your water adventures. From fishing boats to jet skis to luxury yachts, explore our comprehensive guide to watercraft types and find the one that fits your lifestyle.',
      buyersGuideIntro: 'New to boat or PWC shopping? Our comprehensive buyer\'s guide helps you navigate the buying process, from choosing the right type to securing financing and understanding marine surveys.',
    },
    
    features: {
      vehiscore: false,
      financing: true,
      pricingTools: true,
      comparison: true,
    },
  },

  // ========== CYCLE VERTICAL (Motorcycles) ==========
  cycle: {
    slug: 'cycle',
    name: 'Motorcycle',
    plural: 'Motorcycles',
    icon: '🏍️',
    
    seo: {
      home: {
        title: 'Motorcycles for Sale - Sport Bikes, Cruisers, Touring & More',
        description: 'Find your perfect motorcycle from thousands of listings nationwide. Browse sport bikes, cruisers, touring bikes, dirt bikes, and more. Compare prices and connect with dealers.',
        keywords: ['motorcycle for sale', 'sport bike', 'cruiser', 'touring motorcycle', 'dirt bike', 'harley davidson', 'used motorcycle', 'new motorcycle'],
      },
      search: {
        title: 'Search Motorcycles for Sale - Find Sport Bikes, Cruisers & More',
        description: 'Search thousands of motorcycles for sale nationwide. Filter by type, price, location, and features. Find sport bikes, cruisers, touring bikes, and more from trusted dealers.',
        keywords: ['search motorcycle', 'find bike', 'motorcycle listings', 'bike marketplace'],
      },
      vehicleDetail: {
        titleTemplate: '{year} {make} {model} Motorcycle for Sale - {price}',
        descriptionTemplate: '{year} {make} {model} motorcycle for sale. {engine} engine with {mileage} miles. View photos, specs, and dealer info.',
      },
    },
    
    hero: {
      headline: 'Hit the Road on Two Wheels',
      subheadline: 'Cruisers, sport bikes, touring—find the motorcycle that matches your ride',
      searchPlaceholder: 'Search by make or model...',
      backgroundImage: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=1800&q=80', // Motorcycle on road
    },
    
    categories: [
      {
        id: 'sport',
        title: 'Sport Bikes',
        description: 'High-performance motorcycles built for speed and agility',
        slug: 'sport',
      },
      {
        id: 'cruiser',
        title: 'Cruisers',
        description: 'Comfortable, low-slung motorcycles for relaxed riding',
        slug: 'cruiser',
      },
      {
        id: 'touring',
        title: 'Touring Bikes',
        description: 'Long-distance motorcycles with comfort and storage',
        slug: 'touring',
      },
      {
        id: 'dirt-bike',
        title: 'Dirt Bikes',
        description: 'Off-road motorcycles for trail and motocross riding',
        slug: 'dirt-bike',
      },
      {
        id: 'adventure',
        title: 'Adventure Bikes',
        description: 'Dual-sport motorcycles for on and off-road versatility',
        slug: 'adventure',
      },
      {
        id: 'standard',
        title: 'Standard/Naked Bikes',
        description: 'Versatile everyday motorcycles with upright ergonomics',
        slug: 'standard',
      },
    ],
    
    content: {
      browseHeadline: 'Browse Motorcycles by Type',
      exploreIntro: 'Discover the perfect motorcycle for your riding style. From sport bikes to cruisers to adventure touring, explore our comprehensive guide to motorcycle types.',
      buyersGuideIntro: 'New to motorcycle shopping? Our buyer\'s guide helps you navigate the process, from choosing the right type to understanding licensing, safety gear, and maintenance.',
    },
    
    features: {
      vehiscore: false,
      financing: true,
      pricingTools: false,
      comparison: true,
    },
  },

  // ========== ATV VERTICAL ==========
  atv: {
    slug: 'atv',
    name: 'ATV',
    plural: 'ATVs & UTVs',
    icon: '🚜',
    
    seo: {
      home: {
        title: 'ATVs & UTVs for Sale - Four Wheelers, Side-by-Sides & Quads',
        description: 'Find your perfect ATV or UTV from thousands of listings nationwide. Browse sport quads, utility ATVs, side-by-sides, and more. Compare prices and connect with dealers.',
        keywords: ['atv for sale', 'utv for sale', 'four wheeler', 'side by side', 'quad', 'polaris', 'can-am', 'yamaha atv', 'used atv'],
      },
      search: {
        title: 'Search ATVs & UTVs for Sale - Four Wheelers & Side-by-Sides',
        description: 'Search thousands of ATVs and UTVs for sale nationwide. Filter by type, price, location, and features. Find sport and utility models from trusted dealers.',
        keywords: ['search atv', 'find utv', 'atv listings', 'side by side marketplace'],
      },
      vehicleDetail: {
        titleTemplate: '{year} {make} {model} ATV for Sale - {price}',
        descriptionTemplate: '{year} {make} {model} for sale. {engine} engine with {transmission}. View photos, specs, and dealer info.',
      },
    },
    
    hero: {
      headline: 'Built for the Trail Ahead',
      subheadline: 'Shop ATVs and UTVs ready for work or weekend adventures',
      searchPlaceholder: 'Search by make or model...',
      backgroundImage: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1800&q=80', // ATV on trail
    },
    
    categories: [
      {
        id: 'sport-atv',
        title: 'Sport ATVs',
        description: 'High-performance quads for racing and recreation',
        slug: 'sport-atv',
      },
      {
        id: 'utility-atv',
        title: 'Utility ATVs',
        description: 'Work-ready four wheelers for farm and ranch',
        slug: 'utility-atv',
      },
      {
        id: 'side-by-side',
        title: 'Side-by-Sides (UTVs)',
        description: 'Multi-passenger UTVs for work and play',
        slug: 'side-by-side',
      },
      {
        id: 'youth-atv',
        title: 'Youth ATVs',
        description: 'Smaller ATVs designed for younger riders',
        slug: 'youth-atv',
      },
    ],
    
    content: {
      browseHeadline: 'Browse ATVs & UTVs',
      exploreIntro: 'Discover the perfect ATV or UTV for your needs. From sport quads to utility side-by-sides, explore our comprehensive guide.',
      buyersGuideIntro: 'New to ATV shopping? Learn about different types, features, and what to consider when buying a four wheeler or side-by-side.',
    },
    
    features: {
      vehiscore: false,
      financing: true,
      pricingTools: false,
      comparison: true,
    },
  },

  // ========== AUTO VERTICAL ==========
  auto: {
    slug: 'auto',
    name: 'Auto',
    plural: 'Autos',
    icon: '🚗',
    
    seo: {
      home: {
        title: 'Cars & Trucks for Sale - New & Used Vehicles Nationwide',
        description: 'Find your perfect vehicle from thousands of listings nationwide. Browse cars, trucks, SUVs, and vans. Compare prices, get financing, and connect with dealers.',
        keywords: ['cars for sale', 'trucks for sale', 'used cars', 'new cars', 'suv', 'sedan', 'pickup truck', 'vehicle marketplace'],
      },
      search: {
        title: 'Search Cars & Trucks for Sale - Find Vehicles Near You',
        description: 'Search thousands of cars and trucks for sale nationwide. Filter by make, model, price, and location. Find sedans, SUVs, trucks, and more from trusted dealers.',
        keywords: ['search cars', 'find truck', 'car listings', 'auto marketplace', 'vehicle search'],
      },
      vehicleDetail: {
        titleTemplate: '{year} {make} {model} for Sale - {price}',
        descriptionTemplate: '{year} {make} {model} with {mileage} miles. {transmission}, {engine}. View photos, specs, and dealer info. Get financing today.',
      },
    },
    
    hero: {
      headline: 'Drive Your Dream Car Home',
      subheadline: 'Shop quality cars, trucks, and SUVs from reputable dealers near you',
      searchPlaceholder: 'Search by make or model...',
      backgroundImage: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1800&q=80', // Modern car
    },
    
    categories: [
      {
        id: 'sedan',
        title: 'Sedans',
        description: 'Fuel-efficient cars for daily commuting',
        slug: 'sedan',
      },
      {
        id: 'suv',
        title: 'SUVs',
        description: 'Sport utility vehicles for families and adventure',
        slug: 'suv',
      },
      {
        id: 'truck',
        title: 'Trucks',
        description: 'Pickup trucks for work and recreation',
        slug: 'truck',
      },
      {
        id: 'van',
        title: 'Vans',
        description: 'Cargo and passenger vans',
        slug: 'van',
      },
      {
        id: 'coupe',
        title: 'Coupes',
        description: 'Sporty two-door vehicles',
        slug: 'coupe',
      },
    ],
    
    content: {
      browseHeadline: 'Browse Vehicles by Type',
      exploreIntro: 'Discover the perfect vehicle for your needs. From fuel-efficient sedans to powerful trucks, explore our comprehensive guide.',
      buyersGuideIntro: 'New to car shopping? Our buyer\'s guide helps you navigate the process, from test drives to financing and trade-ins.',
    },
    
    features: {
      vehiscore: false,
      financing: true,
      pricingTools: true,
      comparison: true,
    },
  },

  // ========== SNOWMOBILE VERTICAL ==========
  snowmobile: {
    slug: 'snowmobile',
    name: 'Snowmobile',
    plural: 'Snowmobiles',
    icon: '❄️',
    
    seo: {
      home: {
        title: 'Snowmobiles for Sale - New & Used Sleds Nationwide',
        description: 'Find your perfect snowmobile from thousands of listings nationwide. Browse trail, mountain, and utility sleds. Compare prices and connect with dealers.',
        keywords: ['snowmobile for sale', 'sled for sale', 'used snowmobile', 'new snowmobile', 'ski-doo', 'polaris snowmobile', 'arctic cat'],
      },
      search: {
        title: 'Search Snowmobiles for Sale - Find Sleds Near You',
        description: 'Search thousands of snowmobiles for sale nationwide. Filter by type, price, location, and features. Find trail and mountain sleds from trusted dealers.',
        keywords: ['search snowmobile', 'find sled', 'snowmobile listings', 'sled marketplace'],
      },
      vehicleDetail: {
        titleTemplate: '{year} {make} {model} Snowmobile for Sale - {price}',
        descriptionTemplate: '{year} {make} {model} snowmobile for sale. {engine} engine, {track} track. View photos, specs, and dealer info.',
      },
    },
    
    hero: {
      headline: 'Conquer the Snow This Season',
      subheadline: 'Find trail sleds, mountain machines, and touring snowmobiles from top dealers',
      searchPlaceholder: 'Search by make or model...',
      backgroundImage: 'https://images.unsplash.com/photo-1517824806340-3c528a5e1fb1?w=1800&q=80', // Snowmobile in snow
    },
    
    categories: [
      {
        id: 'trail',
        title: 'Trail Snowmobiles',
        description: 'Groomed trail sleds for smooth riding',
        slug: 'trail',
      },
      {
        id: 'mountain',
        title: 'Mountain Snowmobiles',
        description: 'Deep snow sleds for backcountry riding',
        slug: 'mountain',
      },
      {
        id: 'utility',
        title: 'Utility Snowmobiles',
        description: 'Work sleds for hauling and transportation',
        slug: 'utility',
      },
      {
        id: 'performance',
        title: 'Performance Snowmobiles',
        description: 'High-speed racing and sport sleds',
        slug: 'performance',
      },
    ],
    
    content: {
      browseHeadline: 'Browse Snowmobiles',
      exploreIntro: 'Discover the perfect snowmobile for your winter adventures. From trail cruisers to mountain machines, explore our comprehensive guide.',
      buyersGuideIntro: 'New to snowmobile shopping? Learn about different types, features, and what to consider when buying a sled.',
    },
    
    features: {
      vehiscore: false,
      financing: true,
      pricingTools: false,
      comparison: true,
    },
  },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get vertical config by slug
 */
export function getVerticalConfig(slug: string): VerticalConfig | null {
  return VERTICALS[slug as VerticalSlug] || null;
}

/**
 * Check if a vertical slug is valid
 */
export function isValidVertical(slug: string): slug is VerticalSlug {
  return slug in VERTICALS;
}

/**
 * Get all vertical slugs
 */
export function getAllVerticalSlugs(): VerticalSlug[] {
  return Object.keys(VERTICALS) as VerticalSlug[];
}

/**
 * Get all vertical configs
 */
export function getAllVerticals(): VerticalConfig[] {
  return Object.values(VERTICALS);
}
