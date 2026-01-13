import sportAtvLocalImgSrc from '@assets/sport_atv_flipped.png';
import utilityAtvLocalImgSrc from '@assets/utility_atv_flipped.png';
import sideBySideAtvLocalImgSrc from '@assets/side_by_side_atv.png';
import cruiserLocalImgSrc from '@assets/F8A20FB1-F6BC-456E-A876-EBFBDA8AD00D_1764269369639.png';
import sportBikeLocalImgSrc from '@assets/sport-bike-flipped.png';
import touringLocalImgSrc from '@assets/cycle-touring-v3_1765208996977.jpg';
import dirtBikeLocalImgSrc from '@assets/dirt-bike-flipped.png';

export interface Suggestion {
  type: "make" | "model" | "floorplan";
  id: string;
  label: string;
  value: string;
  makeId?: string;
  makeName?: string;
  vertical?: string;
  verticalLabel?: string;
  year?: number | null;
}

export interface PopularMake {
  name: string;
  slug: string;
}

export interface VehicleType {
  name: string;
  slug: string;
  image: string | { src: string };
}

export interface HomeSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSearch: (query: string, filters?: { make?: string; type?: string }) => void;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
  vertical: string;
  autoFocus?: boolean;
}

export interface ModelItem {
  name: string;
  slug: string;
  count: number;
}

export interface OverlayProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  suggestions: Suggestion[];
  showSuggestions: boolean;
  selectedMake: PopularMake | null;
  showAllMakes: boolean;
  isLoadingModels: boolean;
  models: ModelItem[];
  sortedMakes: PopularMake[];
  verticalData: { makes: PopularMake[]; types: VehicleType[]; typeLabel: string };
  onKeyDown: (e: React.KeyboardEvent) => void;
  onCloseOverlay: () => void;
  onSuggestionClick: (suggestion: Suggestion) => void;
  onBackFromModels: () => void;
  onViewAllMakeVehicles: () => void;
  onModelClick: (model: ModelItem) => void;
  onSetShowAllMakes: (show: boolean) => void;
  onMakeClick: (make: PopularMake) => void;
  onPrefetchModels: (make: PopularMake) => void;
  highlightMatch: (text: string, query: string) => JSX.Element;
}

const classAImgSrc = "/rv-images/class-a.png";
const classBImgSrc = "/rv-images/class-b.png";
const classCImgSrc = "/rv-images/class-c.png";
const fifthWheelImgSrc = "/rv-images/fifth-wheel.png";
const travelTrailerImgSrc = "/rv-images/travel-trailer.png";
const toyHaulerImgSrc = "/rv-images/toy-hauler.png";
const truckCamperImgSrc = "/rv-images/truck-camper.png";
const popUpCamperImgSrc = "/rv-images/pop-up-camper.png";

const bowriderImgSrc = "/boat-images/bowrider.jpg";
const pontoonImgSrc = "/boat-images/pontoon.jpg";
const centerConsoleImgSrc = "/boat-images/center-console.jpg";
const bassBoatImgSrc = "/boat-images/bass-boat.jpg";
const cabinCruiserImgSrc = "/boat-images/cruiser.jpg";
const pwcImgSrc = "/boat-images/pwc.jpg";
const skiWakeboardImgSrc = "/boat-images/ski-wakeboard.jpg";
const deckBoatImgSrc = "/boat-images/deck-boat.jpg";

const sedanImgSrc = "/auto-images/sedan.jpg";
const suvImgSrc = "/auto-images/suv.jpg";
const truckImgSrc = "/auto-images/truck.jpg";
const coupeImgSrc = "/auto-images/coupe.jpg";
const minivanImgSrc = "/auto-images/minivan.jpg";

const cruiserImgSrc = cruiserLocalImgSrc;
const sportBikeImgSrc = sportBikeLocalImgSrc;
const touringCycleImgSrc = touringLocalImgSrc;
const dirtBikeImgSrc = dirtBikeLocalImgSrc;
const scooterImgSrc = "/cycle-type-images/touring.jpg";

const atvSportImgSrc = sportAtvLocalImgSrc;
const atvUtilityImgSrc = utilityAtvLocalImgSrc;
const atvSideBySideImgSrc = sideBySideAtvLocalImgSrc;

import snowmobileTrailLocalImgSrc from '@assets/snowmobile-trail.jpg';
const snowmobileTrailImgSrc = typeof snowmobileTrailLocalImgSrc === 'string' ? snowmobileTrailLocalImgSrc : snowmobileTrailLocalImgSrc.src;
import snowmobileMountainLocalImgSrc from '@assets/snowmobile-mountain-flipped.jpg';
const snowmobileMountainImgSrc = typeof snowmobileMountainLocalImgSrc === 'string' ? snowmobileMountainLocalImgSrc : snowmobileMountainLocalImgSrc.src;
import snowmobileTouringLocalImgSrc from '@assets/snowmobile-touring.jpg';
const snowmobileTouringImgSrc = typeof snowmobileTouringLocalImgSrc === 'string' ? snowmobileTouringLocalImgSrc : snowmobileTouringLocalImgSrc.src;

export const VERTICAL_DATA: Record<string, { makes: PopularMake[]; types: VehicleType[]; typeLabel: string }> = {
  rv: {
    makes: [
      { name: "Thor", slug: "thor" },
      { name: "Forest River", slug: "forest-river" },
      { name: "Keystone", slug: "keystone" },
      { name: "Winnebago", slug: "winnebago" },
      { name: "Jayco", slug: "jayco" },
      { name: "Grand Design", slug: "grand-design" },
      { name: "Coachmen", slug: "coachmen" },
      { name: "Heartland", slug: "heartland" },
      { name: "Airstream", slug: "airstream" },
      { name: "Tiffin", slug: "tiffin" },
      { name: "Newmar", slug: "newmar" },
      { name: "Entegra", slug: "entegra" },
    ],
    types: [
      { name: "Class A", slug: "class-a", image: classAImgSrc },
      { name: "Class B", slug: "class-b", image: classBImgSrc },
      { name: "Class C", slug: "class-c", image: classCImgSrc },
      { name: "Fifth Wheel", slug: "fifth-wheel", image: fifthWheelImgSrc },
      { name: "Travel Trailer", slug: "travel-trailer", image: travelTrailerImgSrc },
      { name: "Toy Hauler", slug: "toy-hauler", image: toyHaulerImgSrc },
      { name: "Truck Camper", slug: "truck-camper", image: truckCamperImgSrc },
      { name: "Pop-Up Camper", slug: "pop-up-camper", image: popUpCamperImgSrc },
    ],
    typeLabel: "RV Types",
  },
  boat: {
    makes: [
      { name: "Sea Ray", slug: "sea-ray" },
      { name: "Bayliner", slug: "bayliner" },
      { name: "Yamaha", slug: "yamaha" },
      { name: "Boston Whaler", slug: "boston-whaler" },
      { name: "Chaparral", slug: "chaparral" },
      { name: "Tracker", slug: "tracker" },
      { name: "Ranger", slug: "ranger" },
      { name: "Grady-White", slug: "grady-white" },
      { name: "Bennington", slug: "bennington" },
      { name: "Malibu", slug: "malibu" },
      { name: "MasterCraft", slug: "mastercraft" },
      { name: "Sea-Doo", slug: "sea-doo" },
    ],
    types: [
      { name: "Bowrider", slug: "bowrider", image: bowriderImgSrc },
      { name: "Pontoon", slug: "pontoon", image: pontoonImgSrc },
      { name: "Center Console", slug: "center-console", image: centerConsoleImgSrc },
      { name: "Bass Boat", slug: "bass-boat", image: bassBoatImgSrc },
      { name: "Cruiser", slug: "cruiser", image: cabinCruiserImgSrc },
      { name: "PWC / Jet Ski", slug: "pwc", image: pwcImgSrc },
      { name: "Ski / Wakeboard", slug: "ski-wakeboard", image: skiWakeboardImgSrc },
      { name: "Deck Boat", slug: "deck-boat", image: deckBoatImgSrc },
    ],
    typeLabel: "Boat Types",
  },
  cycle: {
    makes: [
      { name: "Harley-Davidson", slug: "harley-davidson" },
      { name: "Honda", slug: "honda" },
      { name: "Yamaha", slug: "yamaha" },
      { name: "Kawasaki", slug: "kawasaki" },
      { name: "Suzuki", slug: "suzuki" },
      { name: "BMW", slug: "bmw" },
      { name: "Ducati", slug: "ducati" },
      { name: "Indian", slug: "indian" },
      { name: "Triumph", slug: "triumph" },
      { name: "KTM", slug: "ktm" },
      { name: "Can-Am", slug: "can-am" },
      { name: "Aprilia", slug: "aprilia" },
    ],
    types: [
      { name: "Cruiser", slug: "cruiser", image: cruiserImgSrc },
      { name: "Sport Bike", slug: "sport", image: sportBikeImgSrc },
      { name: "Touring", slug: "touring", image: touringCycleImgSrc },
      { name: "Dirt Bike", slug: "dirt-bike", image: dirtBikeImgSrc },
      { name: "Scooter", slug: "scooter", image: scooterImgSrc },
    ],
    typeLabel: "Motorcycle Types",
  },
  auto: {
    makes: [
      { name: "Ford", slug: "ford" },
      { name: "Chevrolet", slug: "chevrolet" },
      { name: "Toyota", slug: "toyota" },
      { name: "Honda", slug: "honda" },
      { name: "Jeep", slug: "jeep" },
      { name: "RAM", slug: "ram" },
      { name: "GMC", slug: "gmc" },
      { name: "BMW", slug: "bmw" },
      { name: "Mercedes-Benz", slug: "mercedes-benz" },
      { name: "Audi", slug: "audi" },
      { name: "Lexus", slug: "lexus" },
      { name: "Tesla", slug: "tesla" },
    ],
    types: [
      { name: "Sedan", slug: "sedan", image: sedanImgSrc },
      { name: "SUV", slug: "suv", image: suvImgSrc },
      { name: "Truck", slug: "truck", image: truckImgSrc },
      { name: "Coupe", slug: "coupe", image: coupeImgSrc },
      { name: "Minivan", slug: "minivan", image: minivanImgSrc },
    ],
    typeLabel: "Body Styles",
  },
  atv: {
    makes: [
      { name: "Polaris", slug: "polaris" },
      { name: "Can-Am", slug: "can-am" },
      { name: "Honda", slug: "honda" },
      { name: "Yamaha", slug: "yamaha" },
      { name: "Kawasaki", slug: "kawasaki" },
      { name: "Arctic Cat", slug: "arctic-cat" },
      { name: "Suzuki", slug: "suzuki" },
      { name: "CFMOTO", slug: "cfmoto" },
      { name: "Textron", slug: "textron" },
      { name: "John Deere", slug: "john-deere" },
      { name: "Kubota", slug: "kubota" },
      { name: "Segway", slug: "segway" },
    ],
    types: [
      { name: "Sport ATV", slug: "sport", image: atvSportImgSrc },
      { name: "Utility ATV", slug: "utility", image: atvUtilityImgSrc },
      { name: "Side-by-Side", slug: "side-by-side", image: atvSideBySideImgSrc },
    ],
    typeLabel: "ATV Types",
  },
  snowmobile: {
    makes: [
      { name: "Ski-Doo", slug: "ski-doo" },
      { name: "Polaris", slug: "polaris" },
      { name: "Arctic Cat", slug: "arctic-cat" },
      { name: "Yamaha", slug: "yamaha" },
      { name: "Lynx", slug: "lynx" },
      { name: "Taiga", slug: "taiga" },
    ],
    types: [
      { name: "Trail", slug: "trail", image: snowmobileTrailImgSrc },
      { name: "Mountain", slug: "mountain", image: snowmobileMountainImgSrc },
      { name: "Touring", slug: "touring", image: snowmobileTouringImgSrc },
    ],
    typeLabel: "Snowmobile Types",
  },
};
