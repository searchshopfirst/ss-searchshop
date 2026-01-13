/**
 * Stock Image Service
 * 
 * Provides Unsplash API integration for fetching stock images
 * for ad creative generation.
 */

const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

interface StockImageResult {
  id: string;
  url: string;
  photographer: string;
  photographer_url: string;
  alt: string;
  src: {
    original: string;
    large: string;
    medium: string;
    small: string;
  };
}

interface UnsplashImage {
  id: string;
  description: string | null;
  alt_description: string | null;
  urls: {
    raw: string;
    full: string;
    regular: string;
    small: string;
    thumb: string;
  };
  user: {
    id: string;
    name: string;
    username: string;
    links: {
      html: string;
    };
  };
}

interface UnsplashSearchResponse {
  total: number;
  total_pages: number;
  results: UnsplashImage[];
}

export class StockImageService {
  private accessKey: string | undefined;
  private baseUrl = 'https://api.unsplash.com';

  constructor() {
    this.accessKey = UNSPLASH_ACCESS_KEY;
  }

  isConfigured(): boolean {
    return !!this.accessKey;
  }

  private getAuthHeader(): string {
    if (!this.accessKey) {
      throw new Error('Unsplash API credentials not configured');
    }
    return `Client-ID ${this.accessKey}`;
  }

  private optimizeSearchQuery(query: string): string {
    const lowerQuery = query.toLowerCase().trim();
    
    const abbreviationExpansions: Record<string, string> = {
      'rv': 'recreational vehicle motorhome',
      'rvs': 'recreational vehicles motorhomes',
      'suv': 'sport utility vehicle',
      'atv': 'all terrain vehicle',
      'ev': 'electric vehicle',
    };
    
    if (abbreviationExpansions[lowerQuery]) {
      console.log(`Stock image search: "${query}" -> "${abbreviationExpansions[lowerQuery]}" (abbreviation expansion)`);
      return abbreviationExpansions[lowerQuery];
    }
    
    let optimizedQuery = query;
    for (const [abbrev, expansion] of Object.entries(abbreviationExpansions)) {
      const regex = new RegExp(`\\b${abbrev}\\b`, 'gi');
      if (regex.test(optimizedQuery)) {
        optimizedQuery = optimizedQuery.replace(regex, expansion);
      }
    }
    
    if (optimizedQuery !== query) {
      console.log(`Stock image search: "${query}" -> "${optimizedQuery}" (abbreviation expansion)`);
    } else {
      console.log(`Stock image search: "${query}" (passed directly)`);
    }
    
    return optimizedQuery;
  }

  async searchImages(
    query: string,
    options: {
      perPage?: number;
      orientation?: 'horizontal' | 'vertical' | 'square';
    } = {}
  ): Promise<StockImageResult[]> {
    if (!this.isConfigured()) {
      throw new Error('Unsplash API credentials not configured. Please add UNSPLASH_ACCESS_KEY to your environment.');
    }

    const { perPage = 30, orientation } = options;
    const optimizedQuery = this.optimizeSearchQuery(query);

    try {
      const params = new URLSearchParams({
        query: optimizedQuery,
        per_page: perPage.toString(),
      });
      
      if (orientation) {
        const orientationMap: Record<string, string> = {
          'horizontal': 'landscape',
          'vertical': 'portrait',
          'square': 'squarish',
        };
        params.append('orientation', orientationMap[orientation] || orientation);
      }

      const url = `${this.baseUrl}/search/photos?${params.toString()}`;
      console.log(`Unsplash API request: ${url}`);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': this.getAuthHeader(),
          'Accept-Version': 'v1',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Unsplash API error:', response.status, errorText);
        throw new Error(`Unsplash API error: ${response.status} - ${errorText}`);
      }

      const data: UnsplashSearchResponse = await response.json();
      console.log(`Unsplash returned ${data.results.length} images (total: ${data.total})`);

      return data.results.map((image: UnsplashImage) => ({
        id: image.id,
        url: `https://unsplash.com/photos/${image.id}`,
        photographer: image.user.name,
        photographer_url: image.user.links.html,
        alt: image.alt_description || image.description || query,
        src: {
          original: image.urls.full,
          large: image.urls.regular,
          medium: image.urls.small,
          small: image.urls.thumb,
        },
      }));
    } catch (error: any) {
      console.error('Error searching Unsplash images:', error);
      throw new Error(`Failed to search images: ${error.message}`);
    }
  }

  async getImageDownloadUrl(imageId: string): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error('Unsplash API credentials not configured');
    }

    console.log(`Getting Unsplash download URL for image: ${imageId}`);

    try {
      const response = await fetch(`${this.baseUrl}/photos/${imageId}/download`, {
        method: 'GET',
        headers: {
          'Authorization': this.getAuthHeader(),
          'Accept-Version': 'v1',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Unsplash download tracking error:', response.status, errorText);
      }

      const data = await response.json();
      console.log(`Got download URL for image ${imageId}`);
      
      return data.url || `https://unsplash.com/photos/${imageId}/download`;
    } catch (error: any) {
      console.error('Error getting Unsplash download URL:', error);
      return `https://images.unsplash.com/photo-${imageId}?w=1200`;
    }
  }

  async getRandomImage(
    query: string,
    orientation: 'horizontal' | 'vertical' | 'square' = 'square'
  ): Promise<StockImageResult | null> {
    try {
      const images = await this.searchImages(query, { perPage: 15, orientation });
      if (images.length === 0) return null;
      
      const randomIndex = Math.floor(Math.random() * images.length);
      return images[randomIndex];
    } catch (error) {
      console.error('Error getting random image:', error);
      return null;
    }
  }

  async getImagesForAdVariations(
    keywords: string[],
    count: number = 3
  ): Promise<StockImageResult[]> {
    const results: StockImageResult[] = [];
    const usedIds = new Set<string>();

    for (let i = 0; i < count; i++) {
      const query = keywords[i % keywords.length] || keywords[0];
      const images = await this.searchImages(query, { perPage: 20, orientation: 'square' });
      
      const unusedImages = images.filter(img => !usedIds.has(img.id));
      if (unusedImages.length > 0) {
        const randomIndex = Math.floor(Math.random() * unusedImages.length);
        const selected = unusedImages[randomIndex];
        usedIds.add(selected.id);
        results.push(selected);
      }
    }

    return results;
  }

  extractKeywordsFromAdCopy(adTitle: string, adBody: string): string[] {
    const text = `${adTitle} ${adBody}`.toLowerCase();
    
    const keywordMappings: Record<string, string[]> = {
      'rv': ['motorhome road trip', 'camper van adventure', 'recreational vehicle camping'],
      'motorhome': ['motorhome road trip', 'rv camping adventure', 'camper van travel'],
      'camper': ['camper van adventure', 'camping road trip', 'rv outdoor lifestyle'],
      'travel trailer': ['travel trailer camping', 'caravan adventure', 'trailer road trip'],
      'camping': ['camping outdoors', 'tent campsite nature', 'outdoor adventure camping'],
      'adventure': ['outdoor adventure', 'nature exploration', 'travel adventure'],
      'road trip': ['road trip scenic', 'highway adventure', 'travel journey car'],
      'vacation': ['vacation travel', 'holiday destination', 'family vacation beach'],
      'travel': ['travel destination', 'vacation adventure', 'journey landscape'],
      'explore': ['explore nature', 'travel discovery', 'adventure destination'],
      'car': ['car driving', 'automobile road', 'vehicle highway'],
      'truck': ['truck outdoors', 'pickup adventure', 'truck road'],
      'boat': ['boat water', 'yacht sailing', 'boating lake'],
      'family': ['happy family outdoor', 'family adventure', 'family vacation'],
      'outdoor': ['outdoor nature', 'outdoor adventure', 'outdoor lifestyle'],
      'nature': ['nature landscape', 'scenic outdoors', 'natural beauty'],
      'luxury': ['luxury lifestyle', 'premium elegant', 'high end modern'],
      'home': ['home interior', 'house modern', 'cozy home'],
      'property': ['real estate property', 'house exterior', 'modern home'],
      'apartment': ['apartment modern', 'condo interior', 'urban living'],
      'food': ['delicious food', 'gourmet cuisine', 'tasty meal'],
      'restaurant': ['restaurant dining', 'fine dining', 'cafe interior'],
      'coffee': ['coffee shop', 'cafe espresso', 'barista coffee'],
      'fitness': ['fitness workout', 'gym exercise', 'healthy active'],
      'gym': ['gym workout', 'fitness training', 'exercise equipment'],
      'health': ['healthy lifestyle', 'wellness fitness', 'active living'],
      'technology': ['technology modern', 'tech digital', 'innovation technology'],
      'software': ['computer software', 'tech modern', 'digital workspace'],
      'app': ['mobile app', 'smartphone technology', 'digital mobile'],
      'fashion': ['fashion style', 'clothing model', 'trendy fashion'],
      'beauty': ['beauty skincare', 'cosmetics beauty', 'makeup beauty'],
    };

    const abstractTerms = ['sale', 'deal', 'shop', 'best', 'affordable', 'discount', 'offer', 'save', 'buy', 'price'];

    const searchQueries: string[] = [];
    
    for (const [keyword, queries] of Object.entries(keywordMappings)) {
      if (text.includes(keyword)) {
        const randomQuery = queries[Math.floor(Math.random() * queries.length)];
        if (!searchQueries.includes(randomQuery)) {
          searchQueries.push(randomQuery);
        }
      }
    }

    if (searchQueries.length > 0) {
      return searchQueries.slice(0, 5);
    }

    const words = text.split(/\s+/)
      .filter(w => w.length > 4)
      .filter(w => !abstractTerms.includes(w))
      .slice(0, 5);
    
    return words.length > 0 ? words : ['product lifestyle', 'business professional', 'modern advertising'];
  }

  async getMultipleImageUrls(imageIds: string[]): Promise<Map<string, string>> {
    const urlMap = new Map<string, string>();
    
    if (!this.isConfigured()) {
      return urlMap;
    }

    for (const imageId of imageIds) {
      try {
        const response = await fetch(
          `https://api.unsplash.com/photos/${imageId}`,
          {
            headers: {
              'Authorization': `Client-ID ${this.accessKey}`,
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          urlMap.set(imageId, data.urls?.regular || data.urls?.full || '');
        }
      } catch (error) {
        console.error(`Error fetching image ${imageId}:`, error);
      }
    }

    return urlMap;
  }
}

export const stockImageService = new StockImageService();
