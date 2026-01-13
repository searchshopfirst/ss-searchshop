export interface NormalizationResult {
  original: string;
  normalized: string;
  confidence: number;
  type: "make" | "model" | "type" | "condition";
}

const MAKE_MAPPINGS: Record<string, string> = {
  "thor motor coach": "Thor",
  "thor motorcoach": "Thor",
  "winnebago industries": "Winnebago",
  "forest river inc": "Forest River",
  "forest river, inc.": "Forest River",
  "grand design rv": "Grand Design",
  "keystone rv": "Keystone",
  "jayco inc": "Jayco",
  "coachmen rv": "Coachmen",
  "heartland rv": "Heartland",
  "newmar corporation": "Newmar",
  "tiffin motorhomes": "Tiffin",
  "entegra coach": "Entegra",
  "airstream inc": "Airstream",
  harley: "Harley-Davidson",
  "harley davidson": "Harley-Davidson",
  hd: "Harley-Davidson",
  chevy: "Chevrolet",
  "sea ray boats": "Sea Ray",
  "boston whaler boats": "Boston Whaler",
};

const TYPE_MAPPINGS: Record<string, string> = {
  "class a motorhome": "Class A",
  "class a gas": "Class A",
  "class a diesel": "Class A Diesel",
  "class b motorhome": "Class B",
  "class b camper van": "Class B",
  "class c motorhome": "Class C",
  "travel trailer": "Travel Trailer",
  tt: "Travel Trailer",
  "fifth wheel": "Fifth Wheel",
  "5th wheel": "Fifth Wheel",
  "toy hauler": "Toy Hauler",
  "pop up": "Pop-Up Camper",
  "popup camper": "Pop-Up Camper",
  "folding trailer": "Pop-Up Camper",
  "truck camper": "Truck Camper",
  "slide in camper": "Truck Camper",
  "center console": "Center Console",
  bowrider: "Bowrider",
  pontoon: "Pontoon",
  cruiser: "Cruiser",
  "sport bike": "Sport",
  sportbike: "Sport",
  touring: "Touring",
  "utility atv": "Utility",
  "sport atv": "Sport",
  "side by side": "Side-by-Side",
  sxs: "Side-by-Side",
  utv: "Side-by-Side",
};

const CONDITION_MAPPINGS: Record<string, string> = {
  new: "New",
  used: "Used",
  "pre-owned": "Used",
  preowned: "Used",
  certified: "Certified Pre-Owned",
  cpo: "Certified Pre-Owned",
  "certified pre-owned": "Certified Pre-Owned",
};

export function normalizeMake(input: string): NormalizationResult {
  const lower = input.toLowerCase().trim();
  const normalized = MAKE_MAPPINGS[lower];
  
  if (normalized) {
    return { original: input, normalized, confidence: 1.0, type: "make" };
  }
  
  // Title case the input as fallback
  const titleCase = input
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
  
  return { original: input, normalized: titleCase, confidence: 0.7, type: "make" };
}

export function normalizeType(input: string): NormalizationResult {
  const lower = input.toLowerCase().trim();
  const normalized = TYPE_MAPPINGS[lower];
  
  if (normalized) {
    return { original: input, normalized, confidence: 1.0, type: "type" };
  }
  
  return { original: input, normalized: input, confidence: 0.5, type: "type" };
}

export function normalizeCondition(input: string): NormalizationResult {
  const lower = input.toLowerCase().trim();
  const normalized = CONDITION_MAPPINGS[lower] || "Used";
  
  return {
    original: input,
    normalized,
    confidence: CONDITION_MAPPINGS[lower] ? 1.0 : 0.6,
    type: "condition",
  };
}

export function normalizePrice(input: string | number): number | null {
  if (typeof input === "number") {
    return input > 0 ? input : null;
  }
  
  const cleaned = input.replace(/[$,\s]/g, "");
  const price = parseFloat(cleaned);
  
  return !isNaN(price) && price > 0 ? price : null;
}

export function normalizeYear(input: string | number): number | null {
  const year = typeof input === "number" ? input : parseInt(input, 10);
  const currentYear = new Date().getFullYear();
  
  if (!isNaN(year) && year >= 1900 && year <= currentYear + 2) {
    return year;
  }
  
  return null;
}

export function normalizeMileage(input: string | number): number | null {
  if (typeof input === "number") {
    return input >= 0 ? Math.round(input) : null;
  }
  
  const cleaned = input.replace(/[,\s]/g, "").toLowerCase();
  
  if (cleaned === "n/a" || cleaned === "na" || cleaned === "") {
    return null;
  }
  
  const mileage = parseInt(cleaned, 10);
  return !isNaN(mileage) && mileage >= 0 ? mileage : null;
}

export interface VehicleNormalizationInput {
  make?: string;
  model?: string;
  type?: string;
  condition?: string;
  price?: string | number;
  year?: string | number;
  mileage?: string | number;
}

export interface NormalizedVehicle {
  make: string | null;
  model: string | null;
  type: string | null;
  condition: string;
  price: number | null;
  year: number | null;
  mileage: number | null;
  normalizations: NormalizationResult[];
}

export function normalizeVehicle(input: VehicleNormalizationInput): NormalizedVehicle {
  const normalizations: NormalizationResult[] = [];
  
  let make: string | null = null;
  if (input.make) {
    const result = normalizeMake(input.make);
    make = result.normalized;
    normalizations.push(result);
  }
  
  let type: string | null = null;
  if (input.type) {
    const result = normalizeType(input.type);
    type = result.normalized;
    normalizations.push(result);
  }
  
  const conditionResult = normalizeCondition(input.condition || "used");
  normalizations.push(conditionResult);
  
  return {
    make,
    model: input.model || null,
    type,
    condition: conditionResult.normalized,
    price: normalizePrice(input.price || 0),
    year: normalizeYear(input.year || 0),
    mileage: normalizeMileage(input.mileage || 0),
    normalizations,
  };
}
