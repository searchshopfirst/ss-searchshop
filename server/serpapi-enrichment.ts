import fetch from "node-fetch";

interface SerpApiResult {
  organic_results?: Array<{
    title: string;
    link: string;
    snippet?: string;
  }>;
  knowledge_graph?: {
    website?: string;
    phone?: string;
    address?: string;
    hours?: Record<string, any>;
    rating?: number;
    reviews?: number;
    place_id?: string;
    data_id?: string;
    thumbnail?: string;
    header_images?: Array<{
      image: string;
      source: string;
    }>;
    logo?: string;
    image?: string;
  };
  local_results?: {
    places?: Array<{
      title: string;
      place_id?: string;
      data_id?: string;
      address?: string;
      phone?: string;
      website?: string;
      hours?: string;
      rating?: number;
      reviews?: number;
      thumbnail?: string;
    }>;
  };
}

interface ImageSearchResult {
  images_results?: Array<{
    original: string;
    thumbnail: string;
    title: string;
    source: string;
    link: string;
  }>;
}

interface EnrichmentResult {
  reviewUrlGoogle: string | null;
  reviewUrlYelp: string | null;
  reviewUrlFacebook: string | null;
  reviewUrlBbb: string | null;
  reviewUrlTrustpilot: string | null;
  reviewUrlBirdeye: string | null;
  reviewUrlConsumeraffairs: string | null;
  reviewUrlYellowpages: string | null;
  reviewUrlFoursquare: string | null;
  reviewUrlAppleMaps: string | null;
  reviewUrlBingMaps: string | null;
  reviewUrlDealerrater: string | null;
  reviewUrlEdmunds: string | null;
  reviewUrlRepairpal: string | null;
  reviewUrlSurecritic: string | null;
  reviewUrlCarfax: string | null;
  reviewUrlKbb: string | null;
  reviewUrlAaa: string | null;
  reviewUrlRvServiceReviews: string | null;
  reviewUrlRvRepairDirect: string | null;
  logoUrl: string | null;
  operatingHours: string | null;
  searchesUsed: number;
}

const SERPAPI_KEY = process.env.SERPAPI_API_KEY;

async function searchSerpApi(query: string): Promise<SerpApiResult | null> {
  if (!SERPAPI_KEY) {
    console.log("[SerpAPI] No API key configured");
    return null;
  }

  try {
    const params = new URLSearchParams({
      q: query,
      api_key: SERPAPI_KEY,
      engine: "google",
      num: "10",
    });

    const response = await fetch(`https://serpapi.com/search?${params.toString()}`, {
      method: "GET",
      headers: { "Accept": "application/json" },
    });

    if (!response.ok) {
      console.error(`[SerpAPI] Error: ${response.status} ${response.statusText}`);
      return null;
    }

    const data = await response.json() as SerpApiResult;
    return data;
  } catch (error) {
    console.error("[SerpAPI] Request failed:", error);
    return null;
  }
}

async function searchImages(query: string): Promise<ImageSearchResult | null> {
  if (!SERPAPI_KEY) {
    return null;
  }

  try {
    const params = new URLSearchParams({
      q: query,
      api_key: SERPAPI_KEY,
      engine: "google_images",
      num: "10",
    });

    const response = await fetch(`https://serpapi.com/search?${params.toString()}`, {
      method: "GET",
      headers: { "Accept": "application/json" },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json() as ImageSearchResult;
    return data;
  } catch (error) {
    console.error("[SerpAPI] Image search failed:", error);
    return null;
  }
}

function isSpecificUrl(url: string, dealerName: string): boolean {
  const genericPaths = [
    '/dealers/',
    '/dealers',
    '/locations/',
    '/locations',
    '/autorepair/',
    '/autorepair',
    '/maps/',
    '/maps',
  ];
  
  for (const path of genericPaths) {
    if (url.endsWith(path) || url.endsWith(path + '/')) {
      return false;
    }
  }
  
  const urlLower = url.toLowerCase();
  const nameParts = dealerName.toLowerCase().split(/\s+/).filter(p => p.length > 2);
  
  for (const part of nameParts) {
    if (urlLower.includes(part)) {
      return true;
    }
  }
  
  if (url.includes('/biz/') || url.includes('/profile/') || 
      url.includes('/business/') || url.includes('/dealer/') ||
      url.includes('/review/') || url.includes('/mip/')) {
    return true;
  }
  
  return false;
}

function extractUrlFromResults(results: SerpApiResult, domain: string, dealerName: string): string | null {
  if (!results.organic_results) return null;
  
  for (const result of results.organic_results) {
    if (result.link && result.link.includes(domain)) {
      if (isSpecificUrl(result.link, dealerName)) {
        return result.link;
      }
    }
  }
  return null;
}

function flattenHours(hours: Record<string, any>): Record<string, string> {
  const result: Record<string, string> = {};
  
  for (const [day, value] of Object.entries(hours)) {
    if (typeof value === 'string') {
      result[day] = value;
    } else if (typeof value === 'object' && value !== null) {
      if (value.opens && value.closes) {
        result[day] = `${value.opens} - ${value.closes}`;
      } else if (Array.isArray(value)) {
        const timeRanges = value.map((v: any) => {
          if (typeof v === 'string') return v;
          if (v.opens && v.closes) return `${v.opens} - ${v.closes}`;
          return null;
        }).filter(Boolean);
        result[day] = timeRanges.join(', ') || 'Hours available';
      } else {
        const timeStr = Object.values(value).filter(v => typeof v === 'string').join(' - ');
        result[day] = timeStr || 'Hours available';
      }
    }
  }
  
  return result;
}

function isValidLogoUrl(url: string, dealerName: string): boolean {
  if (!url || typeof url !== 'string') return false;
  
  const urlLower = url.toLowerCase();
  
  if (!urlLower.startsWith('http')) return false;
  
  const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'];
  const hasImageExtension = imageExtensions.some(ext => urlLower.includes(ext));
  
  const logoIndicators = ['logo', 'brand', 'header', 'masthead'];
  const hasLogoIndicator = logoIndicators.some(ind => urlLower.includes(ind));
  
  const nameParts = dealerName.toLowerCase().split(/\s+/).filter(p => p.length > 2);
  const hasDealerName = nameParts.some(part => urlLower.includes(part));
  
  if (hasLogoIndicator && hasImageExtension) return true;
  if (hasDealerName && hasImageExtension) return true;
  if (hasImageExtension && (urlLower.includes('static') || urlLower.includes('assets') || urlLower.includes('images'))) return true;
  
  return hasImageExtension;
}

async function findDealerLogo(dealerName: string, website?: string): Promise<string | null> {
  console.log(`  Searching for logo...`);
  
  const imageSearch = await searchImages(`${dealerName} logo`);
  
  if (imageSearch?.images_results) {
    for (const img of imageSearch.images_results) {
      if (img.original && isValidLogoUrl(img.original, dealerName)) {
        const titleLower = img.title.toLowerCase();
        const sourceLower = (img.source || '').toLowerCase();
        const nameParts = dealerName.toLowerCase().split(/\s+/).filter(p => p.length > 2);
        
        const isRelevant = nameParts.some(part => 
          titleLower.includes(part) || sourceLower.includes(part)
        );
        
        if (isRelevant) {
          console.log(`    Found logo via image search: ${img.original.substring(0, 80)}...`);
          return img.original;
        }
      }
    }
    
    if (imageSearch.images_results.length > 0) {
      const firstImg = imageSearch.images_results[0];
      if (firstImg.original && isValidLogoUrl(firstImg.original, dealerName)) {
        console.log(`    Found logo (first result): ${firstImg.original.substring(0, 80)}...`);
        return firstImg.original;
      }
    }
  }
  
  console.log(`    Logo not found`);
  return null;
}

export async function enrichDealerWithSerpApi(
  dealerName: string,
  city?: string,
  state?: string,
  website?: string
): Promise<EnrichmentResult> {
  console.log(`\n=== SerpAPI Enrichment: ${dealerName} ===`);
  
  const location = [city, state].filter(Boolean).join(", ");
  const searchBase = location ? `${dealerName} ${location}` : dealerName;
  
  let searchesUsed = 0;
  const result: EnrichmentResult = {
    reviewUrlGoogle: null,
    reviewUrlYelp: null,
    reviewUrlFacebook: null,
    reviewUrlBbb: null,
    reviewUrlTrustpilot: null,
    reviewUrlBirdeye: null,
    reviewUrlConsumeraffairs: null,
    reviewUrlYellowpages: null,
    reviewUrlFoursquare: null,
    reviewUrlAppleMaps: null,
    reviewUrlBingMaps: null,
    reviewUrlDealerrater: null,
    reviewUrlEdmunds: null,
    reviewUrlRepairpal: null,
    reviewUrlSurecritic: null,
    reviewUrlCarfax: null,
    reviewUrlKbb: null,
    reviewUrlAaa: null,
    reviewUrlRvServiceReviews: null,
    reviewUrlRvRepairDirect: null,
    logoUrl: null,
    operatingHours: null,
    searchesUsed: 0,
  };

  const googleSearch = await searchSerpApi(`${searchBase} reviews`);
  searchesUsed++;
  
  if (googleSearch) {
    if (googleSearch.knowledge_graph?.place_id) {
      result.reviewUrlGoogle = `https://www.google.com/maps/place/?q=place_id:${googleSearch.knowledge_graph.place_id}`;
      console.log(`  Found Google Maps via place_id`);
    } else if (googleSearch.knowledge_graph?.data_id) {
      result.reviewUrlGoogle = `https://www.google.com/maps?cid=${googleSearch.knowledge_graph.data_id}`;
      console.log(`  Found Google Maps via data_id`);
    } else if (googleSearch.local_results?.places?.[0]) {
      const place = googleSearch.local_results.places[0];
      if (place.place_id) {
        result.reviewUrlGoogle = `https://www.google.com/maps/place/?q=place_id:${place.place_id}`;
        console.log(`  Found Google Maps via local result place_id`);
      } else if (place.data_id) {
        result.reviewUrlGoogle = `https://www.google.com/maps?cid=${place.data_id}`;
        console.log(`  Found Google Maps via local result data_id`);
      }
      
      if (place.thumbnail && !result.logoUrl) {
        result.logoUrl = place.thumbnail;
        console.log(`  Found thumbnail from local result`);
      }
    }
    
    if (googleSearch.knowledge_graph?.hours) {
      const flatHours = flattenHours(googleSearch.knowledge_graph.hours);
      result.operatingHours = JSON.stringify(flatHours);
      console.log(`  Found operating hours from knowledge graph`);
    }
    
    if (googleSearch.knowledge_graph?.logo) {
      result.logoUrl = googleSearch.knowledge_graph.logo;
      console.log(`  Found logo from knowledge graph`);
    } else if (googleSearch.knowledge_graph?.thumbnail) {
      result.logoUrl = googleSearch.knowledge_graph.thumbnail;
      console.log(`  Found thumbnail from knowledge graph`);
    } else if (googleSearch.knowledge_graph?.image) {
      result.logoUrl = googleSearch.knowledge_graph.image;
      console.log(`  Found image from knowledge graph`);
    }
  }

  const searchTargets = [
    { field: "reviewUrlYelp", query: `${searchBase} site:yelp.com`, domain: "yelp.com" },
    { field: "reviewUrlFacebook", query: `${searchBase} site:facebook.com`, domain: "facebook.com" },
    { field: "reviewUrlBbb", query: `${searchBase} site:bbb.org`, domain: "bbb.org" },
    { field: "reviewUrlTrustpilot", query: `${searchBase} site:trustpilot.com`, domain: "trustpilot.com" },
    { field: "reviewUrlBirdeye", query: `${searchBase} site:birdeye.com`, domain: "birdeye.com" },
    { field: "reviewUrlConsumeraffairs", query: `${searchBase} site:consumeraffairs.com`, domain: "consumeraffairs.com" },
    { field: "reviewUrlYellowpages", query: `${searchBase} site:yellowpages.com`, domain: "yellowpages.com" },
    { field: "reviewUrlFoursquare", query: `${searchBase} site:foursquare.com`, domain: "foursquare.com" },
    { field: "reviewUrlAppleMaps", query: `${searchBase} site:maps.apple.com`, domain: "maps.apple.com" },
    { field: "reviewUrlBingMaps", query: `${searchBase} site:bing.com/maps`, domain: "bing.com" },
    { field: "reviewUrlDealerrater", query: `${searchBase} site:dealerrater.com`, domain: "dealerrater.com" },
    { field: "reviewUrlEdmunds", query: `${searchBase} site:edmunds.com/dealerships`, domain: "edmunds.com" },
    { field: "reviewUrlRepairpal", query: `${searchBase} site:repairpal.com`, domain: "repairpal.com" },
    { field: "reviewUrlSurecritic", query: `${searchBase} site:surecritic.com`, domain: "surecritic.com" },
    { field: "reviewUrlCarfax", query: `${searchBase} site:carfax.com`, domain: "carfax.com" },
    { field: "reviewUrlKbb", query: `${searchBase} dealer site:kbb.com`, domain: "kbb.com" },
    { field: "reviewUrlAaa", query: `${searchBase} site:aaa.com/autorepair`, domain: "aaa.com" },
    { field: "reviewUrlRvServiceReviews", query: `${searchBase} site:rvservicereviews.com`, domain: "rvservicereviews.com" },
    { field: "reviewUrlRvRepairDirect", query: `${searchBase} site:rvrepairdirect.com`, domain: "rvrepairdirect.com" },
  ];

  for (const target of searchTargets) {
    console.log(`  Searching: ${target.query}`);
    const searchResult = await searchSerpApi(target.query);
    searchesUsed++;
    
    if (searchResult) {
      const url = extractUrlFromResults(searchResult, target.domain, dealerName);
      if (url) {
        console.log(`    Found: ${url}`);
        (result as any)[target.field] = url;
      } else {
        console.log(`    Not found`);
      }
    }
    
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  if (!result.logoUrl) {
    const logoUrl = await findDealerLogo(dealerName, website);
    searchesUsed++;
    if (logoUrl) {
      result.logoUrl = logoUrl;
    }
  }

  result.searchesUsed = searchesUsed;
  console.log(`✓ Enrichment complete. Searches used: ${searchesUsed}`);
  
  return result;
}

export function isSerpApiConfigured(): boolean {
  return !!SERPAPI_KEY;
}
