// Vehiscore™ Questionnaire Definitions
// Shop-specific questions for all 7 vehicle categories

import type { ShopType } from './vehiscore-config';
import type { LucideIcon } from 'lucide-react';

// Question types supported
export type QuestionType = 'multiple-choice' | 'multi-select' | 'range' | 'budget' | 'text' | 'yes-no';

// Question configuration structure
export interface QuestionConfig {
  id: string;
  text: string;
  type: QuestionType;
  section?: string; // For grouping questions
  conditional?: {
    dependsOn: string;
    showWhen: string | string[];
  };
  options?: {
    value: string;
    label: string;
    icon?: LucideIcon;
  }[];
  mutuallyExclusive?: string[][]; // Groups of options that can't be selected together
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
  required?: boolean;
}

// RV Questionnaire - Comprehensive (Searchshop's primary category)
// Questions ordered for early elimination: Type → Budget first to filter non-matches immediately
export const RV_QUESTIONS: QuestionConfig[] = [
  // Section 1: RV Type (FIRST - primary filter)
  {
    id: 'rv-type',
    section: 'RV Type',
    text: 'What type of RV interests you most?',
    type: 'multi-select',
    required: true,
    options: [
      { value: 'travel-trailer', label: 'Travel Trailer' },
      { value: 'fifth-wheel', label: 'Fifth Wheel' },
      { value: 'class-a-motorhome', label: 'Class A Motorhome' },
      { value: 'class-b-motorhome', label: 'Class B Motorhome' },
      { value: 'class-b-plus-motorhome', label: 'Class B Plus Motorhome' },
      { value: 'class-c-motorhome', label: 'Class C Motorhome' },
      { value: 'toy-hauler', label: 'Toy Hauler' },
      { value: 'pop-up-camper', label: 'Pop-Up Camper' },
      { value: 'truck-camper', label: 'Truck Camper' },
      { value: 'tear-drop-trailer', label: 'Tear Drop Trailer' },
      { value: 'park-model', label: 'Destination Trailer' },
      { value: 'hybrid-camper', label: 'Hybrid Camper' },
      { value: 'expandable-trailer', label: 'Expandable Trailer' },
    ],
  },
  
  // Section 2: Budget (SECOND - primary filter)
  {
    id: 'budget',
    section: 'Budget',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 1000,
    max: 500000,
    step: 1000,
    unit: '$',
  },
  {
    id: 'financing',
    section: 'Budget',
    text: 'Are you planning to finance?',
    type: 'yes-no',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No, paying cash' },
      { value: 'unsure', label: 'Not sure yet' },
    ],
  },
  
  // Section 3: Condition & Year
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 1990,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
    conditional: {
      dependsOn: 'condition',
      showWhen: ['used', 'either'],
    },
  },
  
  // Section 4: Size & Capacity
  {
    id: 'fuel-type',
    section: 'Size & Capacity',
    text: 'Preferred fuel type?',
    type: 'multiple-choice',
    conditional: {
      dependsOn: 'rv-type',
      showWhen: ['class-a-motorhome', 'class-b-motorhome', 'class-b-plus-motorhome', 'class-c-motorhome'],
    },
    options: [
      { value: 'gas', label: 'Gasoline' },
      { value: 'diesel', label: 'Diesel' },
      { value: 'no-preference', label: 'No preference' },
    ],
  },
  {
    id: 'length',
    section: 'Size & Capacity',
    text: 'What length range are you considering?',
    type: 'budget',
    min: 10,
    max: 45,
    step: 1,
    unit: 'feet',
  },
  {
    id: 'sleeps',
    section: 'Size & Capacity',
    text: 'How many people need to sleep comfortably?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '2', label: '2 people' },
      { value: '4', label: '4 people' },
      { value: '6', label: '6 people' },
      { value: '8+', label: '8 or more' },
      { value: 'flexible', label: 'Flexible' },
    ],
  },
  
  // Section 5: Intent & Experience (moved later - less critical for filtering)
  {
    id: 'buying-timeline',
    section: 'Intent & Experience',
    text: 'Are you looking to buy within...',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '0-3-months', label: '0–3 months' },
      { value: '3-6-months', label: '3–6 months' },
      { value: '6-12-months', label: '6–12 months' },
      { value: 'browsing', label: 'Just browsing for now' },
    ],
  },
  {
    id: 'rv-experience',
    section: 'Intent & Experience',
    text: 'Your RV experience level?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'first-time', label: 'First-time buyer' },
      { value: 'experienced', label: 'Experienced RVer' },
      { value: 'upgrading', label: 'Upgrading from another RV' },
      { value: 'rental-only', label: 'I\'ve only rented before' },
    ],
  },
  
  // Section 5: Features & Amenities
  {
    id: 'features',
    section: 'Features & Amenities',
    text: 'Which features are important to you?',
    type: 'multi-select',
    mutuallyExclusive: [['bath-and-half', 'two-full-baths']], // Can't have both
    options: [
      { value: 'king-bed', label: 'King bed' },
      { value: 'queen-bed', label: 'Queen bed' },
      { value: 'bunk-beds', label: 'Bunk beds' },
      { value: 'outdoor-kitchen', label: 'Outdoor kitchen' },
      { value: 'washer-dryer', label: 'Washer/Dryer' },
      { value: 'bath-and-half', label: 'Bath and a half' },
      { value: 'two-full-baths', label: 'Two full baths' },
      { value: 'fireplace', label: 'Fireplace' },
      { value: 'central-vacuum', label: 'Central vacuum' },
      { value: 'solar-panels', label: 'Solar panels' },
      { value: 'generator', label: 'Generator' },
    ],
  },
  {
    id: 'slideouts',
    section: 'Features & Amenities',
    text: 'How many slide-outs do you prefer?',
    type: 'multiple-choice',
    options: [
      { value: 'dont-care', label: 'Don\'t care' },
      { value: '1+', label: '1 or more' },
      { value: '2+', label: '2 or more' },
      { value: '3+', label: '3 or more' },
      { value: '4+', label: '4 or more' },
    ],
  },
  
  // Section 6: Usage & Lifestyle
  {
    id: 'primary-use',
    section: 'Usage & Lifestyle',
    text: 'What will be your primary use?',
    type: 'multi-select',
    required: true,
    options: [
      { value: 'weekend-getaways', label: 'Weekend getaways' },
      { value: 'extended-trips', label: 'Extended trips (weeks)' },
      { value: 'full-time-living', label: 'Full-time living' },
      { value: 'seasonal-camping', label: 'Seasonal camping' },
      { value: 'tailgating-events', label: 'Tailgating/Events' },
    ],
  },
  {
    id: 'towing-capability',
    section: 'Usage & Lifestyle',
    text: 'Do you already have a tow vehicle?',
    type: 'yes-no',
    conditional: {
      dependsOn: 'rv-type',
      showWhen: ['travel-trailer', 'fifth-wheel', 'toy-hauler', 'pop-up-camper', 'truck-camper', 'tear-drop-trailer', 'park-model', 'hybrid-camper', 'expandable-trailer'],
    },
    options: [
      { value: 'yes', label: 'Yes, I have a tow vehicle' },
      { value: 'no', label: 'No, I\'ll need to buy one' },
    ],
  },
  {
    id: 'towing-capacity-awareness',
    section: 'Usage & Lifestyle',
    text: 'Do you know your vehicle\'s towing capacity?',
    type: 'yes-no',
    conditional: {
      dependsOn: 'rv-type',
      showWhen: ['travel-trailer', 'fifth-wheel', 'toy-hauler', 'pop-up-camper', 'truck-camper', 'tear-drop-trailer', 'park-model', 'hybrid-camper', 'expandable-trailer'],
    },
    options: [
      { value: 'yes', label: 'Yes, I know my limits' },
      { value: 'no', label: 'No, I\'ll need help determining this' },
      { value: 'na', label: 'Not applicable' },
    ],
  },
  
  // Section 7: Preferences
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred RV brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'airstream', label: 'Airstream' },
      { value: 'coachmen', label: 'Coachmen' },
      { value: 'fleetwood', label: 'Fleetwood' },
      { value: 'forest-river', label: 'Forest River' },
      { value: 'grand-design', label: 'Grand Design' },
      { value: 'heartland', label: 'Heartland' },
      { value: 'jayco', label: 'Jayco' },
      { value: 'keystone', label: 'Keystone' },
      { value: 'newmar', label: 'Newmar' },
      { value: 'thor', label: 'Thor' },
      { value: 'tiffin', label: 'Tiffin' },
      { value: 'winnebago', label: 'Winnebago' },
    ],
  },
];

// Auto Questionnaire - Comprehensive (Phase 3B)
export const AUTO_QUESTIONS: QuestionConfig[] = [
  // Section 1: Intent & Budget
  {
    id: 'purchase-intent',
    section: 'Getting Started',
    text: 'What are you looking to do?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'buy', label: 'Buy a vehicle' },
      { value: 'browse', label: 'Just browsing' },
      { value: 'research', label: 'Researching options' },
      { value: 'trade', label: 'Trade-in my current vehicle' },
    ],
  },
  {
    id: 'budget',
    section: 'Getting Started',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 1000,
    max: 150000,
    step: 1000,
    unit: '$',
  },
  
  // Section 2: Vehicle Type & Size
  {
    id: 'vehicle-type',
    section: 'Vehicle Type',
    text: 'What type of vehicle are you looking for?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'sedan', label: 'Sedan' },
      { value: 'suv', label: 'SUV / Crossover' },
      { value: 'truck', label: 'Truck (Pickup)' },
      { value: 'coupe', label: 'Coupe / Sports Car' },
      { value: 'van', label: 'Van / Minivan' },
      { value: 'wagon', label: 'Wagon' },
      { value: 'convertible', label: 'Convertible' },
      { value: 'hatchback', label: 'Hatchback' },
    ],
  },
  {
    id: 'seating-capacity',
    section: 'Vehicle Type',
    text: 'How many passengers do you need to accommodate?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '2', label: '2 seats' },
      { value: '5', label: '5 seats' },
      { value: '7', label: '6-7 seats' },
      { value: '8+', label: '8+ seats' },
    ],
  },
  {
    id: 'cargo-space',
    section: 'Vehicle Type',
    text: 'How important is cargo space?',
    type: 'multiple-choice',
    options: [
      { value: 'critical', label: 'Very important - I need lots of cargo space' },
      { value: 'moderate', label: 'Somewhat important - average trunk space is fine' },
      { value: 'minimal', label: 'Not important - minimal cargo needs' },
    ],
  },
  
  // Section 3: Engine & Fuel
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'cpo', label: 'Certified Pre-Owned' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 2000,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
    conditional: {
      dependsOn: 'condition',
      showWhen: ['used', 'cpo', 'either'],
    },
  },
  {
    id: 'max-mileage',
    section: 'Condition & Year',
    text: 'Maximum mileage you\'d consider?',
    type: 'budget',
    min: 0,
    max: 200000,
    step: 5000,
    unit: 'miles',
    conditional: {
      dependsOn: 'condition',
      showWhen: ['used', 'cpo', 'either'],
    },
  },
  {
    id: 'fuel-type',
    section: 'Engine & Fuel',
    text: 'Preferred fuel type?',
    type: 'multi-select',
    required: true,
    options: [
      { value: 'gas', label: 'Gasoline' },
      { value: 'diesel', label: 'Diesel' },
      { value: 'electric', label: 'Electric (EV)' },
      { value: 'hybrid', label: 'Hybrid' },
      { value: 'plug-in-hybrid', label: 'Plug-in Hybrid (PHEV)' },
    ],
  },
  {
    id: 'mpg-requirement',
    section: 'Engine & Fuel',
    text: 'How important is fuel efficiency?',
    type: 'multiple-choice',
    options: [
      { value: 'critical', label: 'Very important - need 30+ MPG' },
      { value: 'moderate', label: 'Somewhat important - 20-30 MPG is fine' },
      { value: 'minimal', label: 'Not a priority - performance matters more' },
    ],
  },
  
  // Section 4: Features & Safety
  {
    id: 'drive-train',
    section: 'Performance',
    text: 'Preferred drivetrain?',
    type: 'multi-select',
    options: [
      { value: 'fwd', label: 'Front-Wheel Drive (FWD)' },
      { value: 'rwd', label: 'Rear-Wheel Drive (RWD)' },
      { value: 'awd', label: 'All-Wheel Drive (AWD)' },
      { value: '4wd', label: '4-Wheel Drive (4WD)' },
    ],
  },
  {
    id: 'transmission',
    section: 'Performance',
    text: 'Transmission preference?',
    type: 'multiple-choice',
    options: [
      { value: 'automatic', label: 'Automatic' },
      { value: 'manual', label: 'Manual' },
      { value: 'no-preference', label: 'No preference' },
    ],
  },
  {
    id: 'safety-features',
    section: 'Features & Safety',
    text: 'Which safety features are important to you?',
    type: 'multi-select',
    options: [
      { value: 'backup-camera', label: 'Backup Camera' },
      { value: 'blind-spot', label: 'Blind Spot Monitoring' },
      { value: 'lane-assist', label: 'Lane Departure Warning / Assist' },
      { value: 'adaptive-cruise', label: 'Adaptive Cruise Control' },
      { value: 'collision-avoidance', label: 'Collision Avoidance' },
      { value: 'parking-sensors', label: 'Parking Sensors' },
    ],
  },
  {
    id: 'tech-features',
    section: 'Features & Safety',
    text: 'Which technology features do you want?',
    type: 'multi-select',
    options: [
      { value: 'apple-carplay', label: 'Apple CarPlay' },
      { value: 'android-auto', label: 'Android Auto' },
      { value: 'navigation', label: 'Built-in Navigation' },
      { value: 'premium-audio', label: 'Premium Audio System' },
      { value: 'sunroof', label: 'Sunroof / Panoramic Roof' },
      { value: 'heated-seats', label: 'Heated Seats' },
      { value: 'leather', label: 'Leather Interior' },
    ],
  },
  
  // Section 5: Usage & Lifestyle
  {
    id: 'primary-use',
    section: 'Usage & Lifestyle',
    text: 'What will be the primary use of this vehicle?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'commute', label: 'Daily commuting' },
      { value: 'family', label: 'Family transportation' },
      { value: 'weekend', label: 'Weekend getaways / Road trips' },
      { value: 'work', label: 'Work / Commercial use' },
      { value: 'performance', label: 'Performance / Sport driving' },
      { value: 'towing', label: 'Towing trailers / boats' },
    ],
  },
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'bmw', label: 'BMW' },
      { value: 'chevrolet', label: 'Chevrolet' },
      { value: 'dodge', label: 'Dodge' },
      { value: 'ford', label: 'Ford' },
      { value: 'gmc', label: 'GMC' },
      { value: 'honda', label: 'Honda' },
      { value: 'jeep', label: 'Jeep' },
      { value: 'mercedes', label: 'Mercedes-Benz' },
      { value: 'nissan', label: 'Nissan' },
      { value: 'ram', label: 'RAM' },
      { value: 'tesla', label: 'Tesla' },
      { value: 'toyota', label: 'Toyota' },
    ],
  },
];

// ATV Questionnaire - Comprehensive (Phase 3B)
export const ATV_QUESTIONS: QuestionConfig[] = [
  // Section 1: Intent & Budget
  {
    id: 'purchase-intent',
    section: 'Getting Started',
    text: 'What are you looking to do?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'buy', label: 'Buy an ATV/UTV' },
      { value: 'browse', label: 'Just browsing' },
      { value: 'research', label: 'Researching options' },
      { value: 'upgrade', label: 'Upgrade my current ATV' },
    ],
  },
  {
    id: 'budget',
    section: 'Getting Started',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 500,
    max: 50000,
    step: 500,
    unit: '$',
  },
  
  // Section 2: ATV Type & Size
  {
    id: 'atv-type',
    section: 'ATV Type',
    text: 'What type of ATV are you looking for?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'sport', label: 'Sport ATV' },
      { value: 'utility', label: 'Utility ATV' },
      { value: 'youth', label: 'Youth ATV' },
      { value: 'side-by-side', label: 'Side-by-Side / UTV' },
      { value: 'racing', label: 'Racing / Competition' },
    ],
  },
  {
    id: 'engine-size',
    section: 'Engine & Performance',
    text: 'Preferred engine size?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '50-125cc', label: '50-125cc (Youth/Small)' },
      { value: '125-250cc', label: '125-250cc (Mid-size)' },
      { value: '250-450cc', label: '250-450cc (Sport)' },
      { value: '450-700cc', label: '450-700cc (Performance)' },
      { value: '700cc+', label: '700cc+ (Utility/UTV)' },
    ],
  },
  {
    id: 'seating-capacity',
    section: 'ATV Type',
    text: 'How many riders do you need to accommodate?',
    type: 'multiple-choice',
    options: [
      { value: '1', label: '1 rider (solo)' },
      { value: '2', label: '2 riders (tandem)' },
      { value: '4', label: '4 riders (side-by-side)' },
      { value: '6', label: '6 riders (crew)' },
    ],
  },
  
  // Section 3: Condition & Year
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 1990,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
  },
  
  // Section 4: Usage & Terrain
  {
    id: 'primary-terrain',
    section: 'Usage & Terrain',
    text: 'What type of terrain will you primarily ride on?',
    type: 'multi-select',
    required: true,
    options: [
      { value: 'trails', label: 'Trails / Wooded areas' },
      { value: 'mud', label: 'Mud / Swamp' },
      { value: 'desert', label: 'Desert / Sand dunes' },
      { value: 'rocks', label: 'Rocks / Technical terrain' },
      { value: 'farm', label: 'Farm / Ranch work' },
      { value: 'snow', label: 'Snow' },
    ],
  },
  {
    id: 'experience-level',
    section: 'Usage & Terrain',
    text: 'What is your riding experience level?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'beginner', label: 'Beginner - Just starting out' },
      { value: 'intermediate', label: 'Intermediate - Some experience' },
      { value: 'advanced', label: 'Advanced - Very experienced' },
      { value: 'expert', label: 'Expert - Racing/Competition level' },
    ],
  },
  {
    id: 'primary-use',
    section: 'Usage & Terrain',
    text: 'What will be the primary use of this ATV?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'recreation', label: 'Recreation / Trail riding' },
      { value: 'work', label: 'Work / Farm / Ranch' },
      { value: 'hunting', label: 'Hunting' },
      { value: 'racing', label: 'Racing / Competition' },
      { value: 'family', label: 'Family outings' },
    ],
  },
  
  // Section 5: Features & Accessories
  {
    id: 'drive-train',
    section: 'Features',
    text: 'Preferred drivetrain?',
    type: 'multi-select',
    options: [
      { value: '2wd', label: '2-Wheel Drive (2WD)' },
      { value: '4wd', label: '4-Wheel Drive (4WD)' },
      { value: 'selectable', label: 'Selectable 2WD/4WD' },
    ],
  },
  {
    id: 'desired-accessories',
    section: 'Features',
    text: 'Which accessories are important to you?',
    type: 'multi-select',
    options: [
      { value: 'winch', label: 'Winch' },
      { value: 'plow', label: 'Snow plow' },
      { value: 'racks', label: 'Cargo racks' },
      { value: 'roof', label: 'Roof / Windshield' },
      { value: 'storage', label: 'Storage boxes' },
      { value: 'lights', label: 'LED lights' },
    ],
  },
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'arctic-cat', label: 'Arctic Cat' },
      { value: 'can-am', label: 'Can-Am' },
      { value: 'cfmoto', label: 'CFMOTO' },
      { value: 'honda', label: 'Honda' },
      { value: 'kawasaki', label: 'Kawasaki' },
      { value: 'polaris', label: 'Polaris' },
      { value: 'suzuki', label: 'Suzuki' },
      { value: 'yamaha', label: 'Yamaha' },
    ],
  },
];

// PWC Questionnaire - Comprehensive (Phase 3B)
export const PWC_QUESTIONS: QuestionConfig[] = [
  // Section 1: Intent & Budget
  {
    id: 'purchase-intent',
    section: 'Getting Started',
    text: 'What are you looking to do?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'buy', label: 'Buy a personal watercraft' },
      { value: 'browse', label: 'Just browsing' },
      { value: 'research', label: 'Researching options' },
      { value: 'upgrade', label: 'Upgrade my current PWC' },
    ],
  },
  {
    id: 'budget',
    section: 'Getting Started',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 1000,
    max: 30000,
    step: 500,
    unit: '$',
  },
  
  // Section 2: PWC Type & Performance
  {
    id: 'pwc-type',
    section: 'PWC Type',
    text: 'What type of personal watercraft are you looking for?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'recreation', label: 'Recreation / Family fun' },
      { value: 'performance', label: 'Performance / Racing' },
      { value: 'luxury', label: 'Luxury / Touring' },
      { value: 'fishing', label: 'Fishing PWC' },
    ],
  },
  {
    id: 'horsepower-range',
    section: 'Performance',
    text: 'Preferred horsepower range?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '60-90hp', label: '60-90 HP (Entry level)' },
      { value: '90-130hp', label: '90-130 HP (Mid-range)' },
      { value: '130-180hp', label: '130-180 HP (Performance)' },
      { value: '180hp+', label: '180+ HP (High performance)' },
    ],
  },
  {
    id: 'seating-capacity',
    section: 'PWC Type',
    text: 'How many riders do you need to accommodate?',
    type: 'multiple-choice',
    options: [
      { value: '1', label: '1 rider (solo)' },
      { value: '2', label: '2 riders' },
      { value: '3', label: '3 riders' },
      { value: '4', label: '3-4 riders' },
    ],
  },
  
  // Section 3: Condition & Year
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 1990,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
  },
  
  // Section 4: Usage & Features
  {
    id: 'primary-use',
    section: 'Usage',
    text: 'What will be the primary use of this PWC?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'recreation', label: 'Recreation / Family fun' },
      { value: 'water-sports', label: 'Water sports / Towing' },
      { value: 'touring', label: 'Long-distance touring' },
      { value: 'fishing', label: 'Fishing' },
      { value: 'racing', label: 'Racing / Competition' },
    ],
  },
  {
    id: 'experience-level',
    section: 'Usage',
    text: 'What is your riding experience level?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'beginner', label: 'Beginner - Just starting out' },
      { value: 'intermediate', label: 'Intermediate - Some experience' },
      { value: 'advanced', label: 'Advanced - Very experienced' },
      { value: 'expert', label: 'Expert - Racing/Competition level' },
    ],
  },
  {
    id: 'desired-features',
    section: 'Features',
    text: 'Which features are important to you?',
    type: 'multi-select',
    options: [
      { value: 'storage', label: 'Storage compartments' },
      { value: 'reverse', label: 'Reverse / Braking' },
      { value: 'tow-hook', label: 'Tow hook for tubing/skiing' },
      { value: 'gps', label: 'GPS / Navigation' },
      { value: 'sound-system', label: 'Sound system' },
      { value: 'fishing-features', label: 'Fishing rod holders / Cooler' },
    ],
  },
  {
    id: 'towing-needs',
    section: 'Features',
    text: 'Will you need to tow tubes, skiers, or wakeboarders?',
    type: 'yes-no',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No' },
      { value: 'maybe', label: 'Maybe in the future' },
    ],
  },
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'honda', label: 'Honda' },
      { value: 'kawasaki', label: 'Kawasaki' },
      { value: 'sea-doo', label: 'Sea-Doo' },
      { value: 'yamaha', label: 'Yamaha' },
    ],
  },
];

// Boat Questionnaire - Comprehensive (Phase 3B)
export const BOAT_QUESTIONS: QuestionConfig[] = [
  // Section 1: Intent & Budget
  {
    id: 'purchase-intent',
    section: 'Getting Started',
    text: 'What are you looking to do?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'buy', label: 'Buy a boat' },
      { value: 'browse', label: 'Just browsing' },
      { value: 'research', label: 'Researching options' },
      { value: 'upgrade', label: 'Upgrade my current boat' },
    ],
  },
  {
    id: 'budget',
    section: 'Getting Started',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 2000,
    max: 250000,
    step: 1000,
    unit: '$',
  },
  
  // Section 2: Boat Type & Size
  {
    id: 'boat-type',
    section: 'Boat Type',
    text: 'What type of boat are you looking for?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'fishing', label: 'Fishing boat' },
      { value: 'pontoon', label: 'Pontoon / Deck boat' },
      { value: 'ski-wakeboard', label: 'Ski / Wakeboard / Water sports' },
      { value: 'bowrider', label: 'Bowrider / Runabout' },
      { value: 'cruiser', label: 'Cabin cruiser' },
      { value: 'sailboat', label: 'Sailboat' },
      { value: 'yacht', label: 'Yacht' },
      { value: 'inflatable', label: 'Inflatable / Dinghy' },
    ],
  },
  {
    id: 'length-range',
    section: 'Boat Type',
    text: 'Preferred boat length?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '10-16ft', label: '10-16 feet (Small)' },
      { value: '16-20ft', label: '16-20 feet (Medium)' },
      { value: '20-26ft', label: '20-26 feet (Large)' },
      { value: '26-35ft', label: '26-35 feet (Very large)' },
      { value: '35ft+', label: '35+ feet (Yacht)' },
    ],
  },
  {
    id: 'passenger-capacity',
    section: 'Boat Type',
    text: 'How many passengers do you typically accommodate?',
    type: 'multiple-choice',
    options: [
      { value: '2-4', label: '2-4 people' },
      { value: '4-6', label: '4-6 people' },
      { value: '6-8', label: '6-8 people' },
      { value: '8-12', label: '8-12 people' },
      { value: '12+', label: '12+ people' },
    ],
  },
  
  // Section 3: Condition & Year
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 1990,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
  },
  
  // Section 4: Engine & Performance
  {
    id: 'engine-type',
    section: 'Engine & Performance',
    text: 'Preferred engine type?',
    type: 'multi-select',
    options: [
      { value: 'outboard', label: 'Outboard' },
      { value: 'inboard', label: 'Inboard' },
      { value: 'sterndrive', label: 'Sterndrive (I/O)' },
      { value: 'jet', label: 'Jet drive' },
      { value: 'sail', label: 'Sail (no motor)' },
    ],
  },
  {
    id: 'fuel-type',
    section: 'Engine & Performance',
    text: 'Preferred fuel type?',
    type: 'multi-select',
    options: [
      { value: 'gas', label: 'Gasoline' },
      { value: 'diesel', label: 'Diesel' },
      { value: 'electric', label: 'Electric' },
    ],
  },
  
  // Section 5: Usage & Features
  {
    id: 'water-type',
    section: 'Usage',
    text: 'Where will you primarily use this boat?',
    type: 'multi-select',
    required: true,
    options: [
      { value: 'freshwater-lakes', label: 'Freshwater lakes' },
      { value: 'rivers', label: 'Rivers / Streams' },
      { value: 'coastal-saltwater', label: 'Coastal / Saltwater' },
      { value: 'offshore', label: 'Offshore / Ocean' },
    ],
  },
  {
    id: 'primary-use',
    section: 'Usage',
    text: 'What will be the primary use of this boat?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'fishing', label: 'Fishing' },
      { value: 'cruising', label: 'Cruising / Sightseeing' },
      { value: 'water-sports', label: 'Water sports (skiing, tubing, wakeboarding)' },
      { value: 'entertaining', label: 'Entertaining / Parties' },
      { value: 'sailing', label: 'Sailing' },
      { value: 'diving', label: 'Diving / Snorkeling' },
      { value: 'overnight', label: 'Overnight / Liveaboard' },
    ],
  },
  {
    id: 'desired-features',
    section: 'Features',
    text: 'Which features are important to you?',
    type: 'multi-select',
    options: [
      { value: 'fish-finder', label: 'Fish finder / Sonar' },
      { value: 'gps', label: 'GPS / Chartplotter' },
      { value: 'cabin', label: 'Cabin / Sleeping quarters' },
      { value: 'bathroom', label: 'Bathroom / Head' },
      { value: 'galley', label: 'Galley / Kitchen' },
      { value: 'bimini', label: 'Bimini top / Sun shade' },
      { value: 'live-well', label: 'Live well (for fishing)' },
      { value: 'tow-tower', label: 'Tow tower (for water sports)' },
    ],
  },
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'bayliner', label: 'Bayliner' },
      { value: 'boston-whaler', label: 'Boston Whaler' },
      { value: 'chris-craft', label: 'Chris-Craft' },
      { value: 'grady-white', label: 'Grady-White' },
      { value: 'malibu', label: 'Malibu' },
      { value: 'mastercraft', label: 'MasterCraft' },
      { value: 'ranger', label: 'Ranger' },
      { value: 'scout', label: 'Scout' },
      { value: 'sea-ray', label: 'Sea Ray' },
      { value: 'tracker', label: 'Tracker' },
    ],
  },
];

// Snowmobile Questionnaire - Comprehensive (Phase 3B)
export const SNOWMOBILE_QUESTIONS: QuestionConfig[] = [
  // Section 1: Intent & Budget
  {
    id: 'purchase-intent',
    section: 'Getting Started',
    text: 'What are you looking to do?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'buy', label: 'Buy a snowmobile' },
      { value: 'browse', label: 'Just browsing' },
      { value: 'research', label: 'Researching options' },
      { value: 'upgrade', label: 'Upgrade my current snowmobile' },
    ],
  },
  {
    id: 'budget',
    section: 'Getting Started',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 1000,
    max: 30000,
    step: 500,
    unit: '$',
  },
  
  // Section 2: Snowmobile Type & Performance
  {
    id: 'snowmobile-type',
    section: 'Snowmobile Type',
    text: 'What type of snowmobile are you looking for?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'trail', label: 'Trail' },
      { value: 'mountain', label: 'Mountain / Deep snow' },
      { value: 'performance', label: 'Performance / Racing' },
      { value: 'utility', label: 'Utility / Work' },
      { value: 'touring', label: 'Touring / Long distance' },
      { value: 'youth', label: 'Youth' },
    ],
  },
  {
    id: 'engine-size',
    section: 'Engine & Performance',
    text: 'Preferred engine size?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '120-200cc', label: '120-200cc (Youth)' },
      { value: '400-600cc', label: '400-600cc (Mid-range)' },
      { value: '600-800cc', label: '600-800cc (Performance)' },
      { value: '800cc+', label: '800cc+ (High performance)' },
    ],
  },
  {
    id: 'track-length',
    section: 'Performance',
    text: 'Preferred track length?',
    type: 'multiple-choice',
    options: [
      { value: '121-129in', label: '121-129 inches (Trail)' },
      { value: '136-144in', label: '136-144 inches (Cross-over)' },
      { value: '146-154in', label: '146-154 inches (Mountain)' },
      { value: '154in+', label: '154+ inches (Deep snow)' },
    ],
  },
  
  // Section 3: Condition & Year
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 1990,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
  },
  
  // Section 4: Usage & Features
  {
    id: 'primary-terrain',
    section: 'Usage',
    text: 'What type of terrain will you primarily ride on?',
    type: 'multi-select',
    required: true,
    options: [
      { value: 'groomed-trails', label: 'Groomed trails' },
      { value: 'backcountry', label: 'Backcountry / Powder' },
      { value: 'mountains', label: 'Mountain terrain' },
      { value: 'lakes', label: 'Lakes / Flat terrain' },
      { value: 'work', label: 'Work / Utility use' },
    ],
  },
  {
    id: 'experience-level',
    section: 'Usage',
    text: 'What is your riding experience level?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'beginner', label: 'Beginner - Just starting out' },
      { value: 'intermediate', label: 'Intermediate - Some experience' },
      { value: 'advanced', label: 'Advanced - Very experienced' },
      { value: 'expert', label: 'Expert - Racing/Competition level' },
    ],
  },
  {
    id: 'seating-capacity',
    section: 'Features',
    text: 'Do you need passenger seating?',
    type: 'yes-no',
    options: [
      { value: 'yes', label: 'Yes - 2-up seating' },
      { value: 'no', label: 'No - Solo only' },
      { value: 'maybe', label: 'Maybe - flexible' },
    ],
  },
  {
    id: 'desired-features',
    section: 'Features',
    text: 'Which features are important to you?',
    type: 'multi-select',
    options: [
      { value: 'electric-start', label: 'Electric start' },
      { value: 'reverse', label: 'Reverse' },
      { value: 'heated-grips', label: 'Heated grips / Seat' },
      { value: 'storage', label: 'Storage compartments' },
      { value: 'windshield', label: 'Windshield' },
      { value: 'tracks', label: 'Specialized tracks' },
    ],
  },
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'arctic-cat', label: 'Arctic Cat' },
      { value: 'polaris', label: 'Polaris' },
      { value: 'ski-doo', label: 'Ski-Doo' },
      { value: 'yamaha', label: 'Yamaha' },
    ],
  },
];

// Motorcycle Questionnaire - Comprehensive (Phase 3B)
export const CYCLE_QUESTIONS: QuestionConfig[] = [
  // Section 1: Intent & Budget
  {
    id: 'purchase-intent',
    section: 'Getting Started',
    text: 'What are you looking to do?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'buy', label: 'Buy a motorcycle' },
      { value: 'browse', label: 'Just browsing' },
      { value: 'research', label: 'Researching options' },
      { value: 'upgrade', label: 'Upgrade my current bike' },
    ],
  },
  {
    id: 'budget',
    section: 'Getting Started',
    text: 'What\'s your budget range?',
    type: 'budget',
    required: true,
    min: 1000,
    max: 50000,
    step: 500,
    unit: '$',
  },
  
  // Section 2: Motorcycle Type & Style
  {
    id: 'cycle-type',
    section: 'Motorcycle Type',
    text: 'What type of motorcycle are you looking for?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'cruiser', label: 'Cruiser / Chopper' },
      { value: 'sport', label: 'Sport / Supersport' },
      { value: 'touring', label: 'Touring' },
      { value: 'adventure', label: 'Adventure / Dual-sport' },
      { value: 'standard', label: 'Standard / Naked' },
      { value: 'dirt', label: 'Dirt bike / Off-road' },
      { value: 'scooter', label: 'Scooter / Moped' },
      { value: 'cafe-racer', label: 'Café racer / Retro' },
    ],
  },
  {
    id: 'engine-size',
    section: 'Engine & Performance',
    text: 'Preferred engine size?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: '50-250cc', label: '50-250cc (Beginner)' },
      { value: '250-500cc', label: '250-500cc (Entry-level)' },
      { value: '500-750cc', label: '500-750cc (Mid-range)' },
      { value: '750-1000cc', label: '750-1000cc (Performance)' },
      { value: '1000cc+', label: '1000cc+ (High performance)' },
    ],
  },
  {
    id: 'seat-height',
    section: 'Fit & Comfort',
    text: 'Preferred seat height?',
    type: 'multiple-choice',
    options: [
      { value: 'low', label: 'Low (26-29 inches) - Easier to flat-foot' },
      { value: 'medium', label: 'Medium (29-32 inches) - Standard' },
      { value: 'tall', label: 'Tall (32+ inches) - Adventure/Dirt' },
      { value: 'no-preference', label: 'No preference' },
    ],
  },
  
  // Section 3: Condition & Year
  {
    id: 'condition',
    section: 'Condition & Year',
    text: 'What condition are you interested in?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'new', label: 'New' },
      { value: 'used', label: 'Used' },
      { value: 'either', label: 'Either' },
    ],
  },
  {
    id: 'year-range',
    section: 'Condition & Year',
    text: 'Preferred year range?',
    type: 'budget',
    min: 1990,
    max: new Date().getFullYear() + 1,
    step: 1,
    unit: 'year',
  },
  
  // Section 4: Usage & Features
  {
    id: 'primary-use',
    section: 'Usage',
    text: 'What will be the primary use of this motorcycle?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'commute', label: 'Daily commuting' },
      { value: 'weekend', label: 'Weekend rides / Recreation' },
      { value: 'touring', label: 'Long-distance touring' },
      { value: 'off-road', label: 'Off-road / Trail riding' },
      { value: 'track', label: 'Track days / Racing' },
      { value: 'urban', label: 'City / Urban riding' },
    ],
  },
  {
    id: 'experience-level',
    section: 'Usage',
    text: 'What is your riding experience level?',
    type: 'multiple-choice',
    required: true,
    options: [
      { value: 'beginner', label: 'Beginner - New to motorcycles' },
      { value: 'intermediate', label: 'Intermediate - Some experience' },
      { value: 'advanced', label: 'Advanced - Very experienced' },
      { value: 'expert', label: 'Expert - Professional/Track rider' },
    ],
  },
  {
    id: 'passenger-needs',
    section: 'Features',
    text: 'Will you need to carry a passenger?',
    type: 'yes-no',
    options: [
      { value: 'yes', label: 'Yes - Frequently' },
      { value: 'no', label: 'No - Solo riding only' },
      { value: 'occasionally', label: 'Occasionally' },
    ],
  },
  {
    id: 'desired-features',
    section: 'Features',
    text: 'Which features are important to you?',
    type: 'multi-select',
    options: [
      { value: 'abs', label: 'ABS (Anti-lock brakes)' },
      { value: 'traction-control', label: 'Traction control' },
      { value: 'cruise-control', label: 'Cruise control' },
      { value: 'saddlebags', label: 'Saddlebags / Storage' },
      { value: 'windshield', label: 'Windshield / Fairing' },
      { value: 'heated-grips', label: 'Heated grips' },
      { value: 'quick-shifter', label: 'Quick shifter' },
    ],
  },
  {
    id: 'preferred-brands',
    section: 'Preferences',
    text: 'Any preferred brands? (Optional)',
    type: 'multi-select',
    required: false,
    options: [
      { value: 'bmw', label: 'BMW' },
      { value: 'ducati', label: 'Ducati' },
      { value: 'harley-davidson', label: 'Harley-Davidson' },
      { value: 'honda', label: 'Honda' },
      { value: 'indian', label: 'Indian' },
      { value: 'kawasaki', label: 'Kawasaki' },
      { value: 'ktm', label: 'KTM' },
      { value: 'suzuki', label: 'Suzuki' },
      { value: 'triumph', label: 'Triumph' },
      { value: 'yamaha', label: 'Yamaha' },
    ],
  },
];

// Map shop types to their questions
export const QUESTIONNAIRES: Record<ShopType, QuestionConfig[]> = {
  rv: RV_QUESTIONS,
  auto: AUTO_QUESTIONS,
  atv: ATV_QUESTIONS,
  pwc: PWC_QUESTIONS,
  boat: BOAT_QUESTIONS,
  snowmobile: SNOWMOBILE_QUESTIONS,
  cycle: CYCLE_QUESTIONS,
};

// Get questions for a shop type
export function getQuestionnaire(shopType: ShopType): QuestionConfig[] {
  return QUESTIONNAIRES[shopType] || [];
}

// Validate if a question should be shown based on conditional logic
export function shouldShowQuestion(
  question: QuestionConfig,
  answers: Record<string, any>
): boolean {
  if (!question.conditional) return true;
  
  const { dependsOn, showWhen } = question.conditional;
  const dependentAnswer = answers[dependsOn];
  
  if (!dependentAnswer) return false;
  
  if (Array.isArray(showWhen)) {
    return showWhen.includes(dependentAnswer);
  }
  
  return dependentAnswer === showWhen;
}
