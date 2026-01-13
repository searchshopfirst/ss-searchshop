export interface VerticalConfig {
  key: string;
  singular: string;
  plural: string;
  icon: string;
  description: string;
  color: string;
  searchPlaceholder: string;
  features: string[];
}

export const VERTICALS: Record<string, VerticalConfig> = {
  rv: {
    key: 'rv',
    singular: 'RV',
    plural: 'RVs',
    icon: 'Caravan',
    description: 'Recreational vehicles, motorhomes, and travel trailers',
    color: 'hsl(142, 76%, 36%)',
    searchPlaceholder: 'Search RVs by make, model, or type...',
    features: ['floorplan', 'slideouts', 'sleeps', 'length'],
  },
  boat: {
    key: 'boat',
    singular: 'Boat',
    plural: 'Boats',
    icon: 'Ship',
    description: 'Powerboats, sailboats, and watercraft',
    color: 'hsl(199, 89%, 48%)',
    searchPlaceholder: 'Search boats by make, model, or type...',
    features: ['length', 'beam', 'draft', 'engineHours'],
  },
  cycle: {
    key: 'cycle',
    singular: 'Motorcycle',
    plural: 'Motorcycles',
    icon: 'Bike',
    description: 'Motorcycles, cruisers, and sport bikes',
    color: 'hsl(0, 84%, 60%)',
    searchPlaceholder: 'Search motorcycles by make, model, or type...',
    features: ['engineSize', 'mileage'],
  },
  atv: {
    key: 'atv',
    singular: 'ATV',
    plural: 'ATVs',
    icon: 'Truck',
    description: 'ATVs, UTVs, and side-by-sides',
    color: 'hsl(25, 95%, 53%)',
    searchPlaceholder: 'Search ATVs by make, model, or type...',
    features: ['engineSize', 'driveType'],
  },
  auto: {
    key: 'auto',
    singular: 'Auto',
    plural: 'Autos',
    icon: 'Car',
    description: 'Cars, trucks, and SUVs',
    color: 'hsl(262, 83%, 58%)',
    searchPlaceholder: 'Search autos by make, model, or type...',
    features: ['mileage', 'transmission', 'drivetrain', 'fuelType'],
  },
  snowmobile: {
    key: 'snowmobile',
    singular: 'Snowmobile',
    plural: 'Snowmobiles',
    icon: 'Snowflake',
    description: 'Snowmobiles and winter vehicles',
    color: 'hsl(200, 98%, 39%)',
    searchPlaceholder: 'Search snowmobiles by make, model, or type...',
    features: ['engineSize', 'trackLength'],
  },
};

export const VERTICAL_KEYS = Object.keys(VERTICALS);
export type VerticalKey = keyof typeof VERTICALS;

export function isValidVertical(vertical: string): boolean {
  return vertical in VERTICALS;
}

export function getVerticalConfig(vertical: string): VerticalConfig | undefined {
  return VERTICALS[vertical.toLowerCase()];
}
