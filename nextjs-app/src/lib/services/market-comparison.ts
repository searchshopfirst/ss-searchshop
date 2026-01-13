export interface MarketStats {
  avgPrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  totalListings: number;
  pricePercentile: number;
}

export interface DealRating {
  score: number;
  label: "Great Deal" | "Good Deal" | "Fair Price" | "Above Market" | "High Price";
  savings: number;
  percentBelow: number;
}

export async function getMarketStats(
  vertical: string,
  make: string,
  model?: string,
  yearMin?: number,
  yearMax?: number
): Promise<MarketStats | null> {
  // Mock market stats - would query database in production
  const mockStats: Record<string, MarketStats> = {
    rv: { avgPrice: 89500, medianPrice: 75000, minPrice: 15000, maxPrice: 500000, totalListings: 15678, pricePercentile: 50 },
    boat: { avgPrice: 45000, medianPrice: 35000, minPrice: 5000, maxPrice: 250000, totalListings: 8456, pricePercentile: 50 },
    cycle: { avgPrice: 12500, medianPrice: 10000, minPrice: 2000, maxPrice: 50000, totalListings: 12345, pricePercentile: 50 },
    atv: { avgPrice: 8500, medianPrice: 7000, minPrice: 1500, maxPrice: 25000, totalListings: 5678, pricePercentile: 50 },
    auto: { avgPrice: 35000, medianPrice: 28000, minPrice: 5000, maxPrice: 150000, totalListings: 45678, pricePercentile: 50 },
    snowmobile: { avgPrice: 9500, medianPrice: 8000, minPrice: 2000, maxPrice: 20000, totalListings: 3456, pricePercentile: 50 },
  };

  return mockStats[vertical] || null;
}

export function calculateDealRating(
  vehiclePrice: number,
  marketStats: MarketStats
): DealRating {
  const priceDiff = marketStats.avgPrice - vehiclePrice;
  const percentBelow = (priceDiff / marketStats.avgPrice) * 100;

  let score: number;
  let label: DealRating["label"];

  if (percentBelow >= 15) {
    score = 95;
    label = "Great Deal";
  } else if (percentBelow >= 8) {
    score = 85;
    label = "Good Deal";
  } else if (percentBelow >= -5) {
    score = 70;
    label = "Fair Price";
  } else if (percentBelow >= -15) {
    score = 50;
    label = "Above Market";
  } else {
    score = 30;
    label = "High Price";
  }

  return {
    score,
    label,
    savings: Math.max(0, priceDiff),
    percentBelow: Math.max(0, percentBelow),
  };
}

export async function getDealRating(
  vehicleId: number
): Promise<DealRating | null> {
  // Mock - would fetch vehicle and calculate in production
  const mockVehicle = {
    vertical: "rv",
    price: 75000,
  };

  const marketStats = await getMarketStats(mockVehicle.vertical, "");
  if (!marketStats) return null;

  return calculateDealRating(mockVehicle.price, marketStats);
}

export async function getPriceTrends(
  vertical: string,
  make: string,
  model?: string
): Promise<{ trend: "up" | "down" | "stable"; changePercent: number }> {
  return {
    trend: "stable",
    changePercent: 0,
  };
}
