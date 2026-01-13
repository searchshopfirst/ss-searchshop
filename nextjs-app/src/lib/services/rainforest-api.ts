const RAINFOREST_API_KEY = process.env.RAINFOREST_API_KEY;
const RAINFOREST_BASE_URL = 'https://api.rainforestapi.com/request';

export interface RainforestProductData {
  title: string;
  description: string;
  brand: string;
  price: number | null;
  currency: string;
  imageUrl: string;
  images: string[];
  asin: string;
  rating: number | null;
  reviewCount: number | null;
  features: string[];
  category: string;
  availability: string;
  url: string;
}

export interface RainforestApiResponse {
  success: boolean;
  data?: RainforestProductData;
  error?: string;
}

function extractAsinFromUrl(url: string): string | null {
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/i,
    /\/gp\/product\/([A-Z0-9]{10})/i,
    /\/product\/([A-Z0-9]{10})/i,
    /\/ASIN\/([A-Z0-9]{10})/i,
    /amazon\.com.*?\/([A-Z0-9]{10})(?:[/?]|$)/i,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

function isShortUrl(url: string): boolean {
  return url.includes('amzn.to') || url.includes('a.co') || url.includes('amzn.com');
}

async function resolveShortUrl(shortUrl: string): Promise<string | null> {
  try {
    const response = await fetch(shortUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      },
    });
    
    const finalUrl = response.url;
    
    if (finalUrl.includes('/hz/mobile/mission') || finalUrl.includes('/gp/r.html')) {
      const html = await response.text();
      const asinMatch = html.match(/\/dp\/([A-Z0-9]{10})/i) || 
                        html.match(/data-asin="([A-Z0-9]{10})"/i) ||
                        html.match(/"asin":"([A-Z0-9]{10})"/i);
      if (asinMatch) {
        return `https://www.amazon.com/dp/${asinMatch[1]}`;
      }
      console.log('Could not extract ASIN from mobile mission page');
      return null;
    }
    
    return finalUrl;
  } catch (error) {
    console.error('Failed to resolve short URL:', error);
    return null;
  }
}

export async function fetchAmazonProduct(urlOrAsin: string): Promise<RainforestApiResponse> {
  if (!RAINFOREST_API_KEY) {
    return {
      success: false,
      error: 'Rainforest API key not configured. Please add RAINFOREST_API_KEY to your environment variables.',
    };
  }

  let resolvedUrl = urlOrAsin;
  
  if (urlOrAsin.startsWith('http') && isShortUrl(urlOrAsin)) {
    const resolved = await resolveShortUrl(urlOrAsin);
    if (resolved) {
      resolvedUrl = resolved;
      console.log('Resolved short URL:', urlOrAsin, '->', resolved);
    } else {
      return {
        success: false,
        error: 'Could not resolve the shortened Amazon URL. This may be a mobile mission link that requires the actual product page URL. Please copy the URL from the Amazon product page directly (look for /dp/XXXXXXXXXX in the URL).',
      };
    }
  }
  
  if (resolvedUrl.includes('/hz/mobile/mission') || resolvedUrl.includes('/gp/r.html')) {
    return {
      success: false,
      error: 'This is an Amazon affiliate redirect link that cannot be imported directly. Please: 1) Click the link in your browser to open the product page, 2) Copy the new URL from your browser address bar (it should contain /dp/ followed by 10 characters like /dp/B08XYZ1234), 3) Paste that URL here.',
    };
  }

  const asin = resolvedUrl.startsWith('http') 
    ? extractAsinFromUrl(resolvedUrl) 
    : resolvedUrl;

  if (!asin) {
    return {
      success: false,
      error: 'Could not extract ASIN from the provided URL. Please ensure this is a valid Amazon product URL.',
    };
  }

  try {
    const params = new URLSearchParams({
      api_key: RAINFOREST_API_KEY,
      type: 'product',
      amazon_domain: 'amazon.com',
      asin: asin,
    });

    const response = await fetch(`${RAINFOREST_BASE_URL}?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Rainforest API error:', errorText);
      return {
        success: false,
        error: `API request failed: ${response.status} ${response.statusText}`,
      };
    }

    const result = await response.json();

    if (result.request_info?.success === false) {
      return {
        success: false,
        error: result.request_info?.message || 'Failed to fetch product data',
      };
    }

    const product = result.product;
    if (!product) {
      return {
        success: false,
        error: 'No product data found for this ASIN',
      };
    }

    const productData: RainforestProductData = {
      title: product.title || '',
      description: product.description || product.feature_bullets?.join(' ') || '',
      brand: product.brand || '',
      price: product.buybox_winner?.price?.value || product.price?.value || null,
      currency: product.buybox_winner?.price?.currency || product.price?.currency || 'USD',
      imageUrl: product.main_image?.link || product.images?.[0]?.link || '',
      images: product.images?.map((img: any) => img.link).filter(Boolean) || [],
      asin: asin,
      rating: product.rating || null,
      reviewCount: product.ratings_total || null,
      features: product.feature_bullets || [],
      category: product.categories?.map((c: any) => c.name).join(' > ') || '',
      availability: product.buybox_winner?.availability?.raw || 'Unknown',
      url: product.link || `https://www.amazon.com/dp/${asin}`,
    };

    return {
      success: true,
      data: productData,
    };
  } catch (error) {
    console.error('Rainforest API fetch error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

export function isRainforestConfigured(): boolean {
  return !!RAINFOREST_API_KEY;
}
