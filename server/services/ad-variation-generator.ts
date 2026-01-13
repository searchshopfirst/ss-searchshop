/**
 * Ad Variation Generator Service
 * 
 * AI-powered ad creative generation using OpenAI GPT-4o-mini
 * for generating ad copy variations with optional stock image integration.
 */

import OpenAI from 'openai';
import { stockImageService } from './stock-image';

// Use Replit AI Integrations if available, otherwise fall back to direct API key
const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY || '',
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || undefined,
});

export interface SelectedStockImage {
  url: string;
  photographer: string;
  photographer_url: string;
  pexels_url?: string;
  unsplash_url?: string;
  is_custom?: boolean;
}

export interface AdVariationRequest {
  original_title?: string;
  original_body: string;
  original_description?: string;
  original_cta?: string;
  image_url?: string;
  link_url?: string;
  variations_count: number;
  variation_style?: 'conservative' | 'creative' | 'aggressive';
  target_audience?: string;
  campaign_objective?: string;
  generate_images?: boolean;
  image_style?: 'photorealistic' | 'illustration' | 'minimal' | 'bold';
  product_description?: string;
  use_stock_images?: boolean;
  use_custom_image?: boolean;
  ad_name?: string;
  selected_images?: SelectedStockImage[];
}

export interface GeneratedAdVariation {
  variation_number: number;
  title: string;
  body: string;
  description: string;
  cta: string;
  reasoning: string;
  generated_image_url?: string;
  image_prompt?: string;
  stock_image_attribution?: {
    photographer: string;
    photographer_url: string;
    pexels_url: string;
  };
}

export class AdVariationGeneratorService {
  private inferProductCategory(adName: string, adBody: string, adTitle: string): string {
    const text = `${adName} ${adBody} ${adTitle}`.toLowerCase();
    
    const categories: { [key: string]: string[] } = {
      'RV, motorhome, camper van, and recreational vehicle sales': ['rv', 'motorhome', 'camper', 'travel trailer', 'fifth wheel', 'caravan'],
      'automotive and vehicle sales': ['car', 'truck', 'suv', 'vehicle', 'auto', 'dealership'],
      'boat and marine sales': ['boat', 'yacht', 'marine', 'watercraft', 'pontoon', 'fishing boat'],
      'motorcycle and powersports': ['motorcycle', 'bike', 'atv', 'utv', 'side by side', 'dirt bike'],
      'real estate and property': ['home', 'house', 'property', 'real estate', 'apartment', 'condo'],
      'travel and tourism': ['travel', 'vacation', 'trip', 'tour', 'destination', 'flight', 'hotel'],
      'fitness and health': ['fitness', 'gym', 'workout', 'health', 'wellness', 'yoga'],
      'technology and software': ['software', 'app', 'tech', 'digital', 'saas', 'platform'],
      'fashion and apparel': ['fashion', 'clothing', 'style', 'wear', 'outfit', 'dress'],
      'food and restaurant': ['food', 'restaurant', 'dining', 'eat', 'menu', 'cuisine'],
      'beauty and skincare': ['beauty', 'skincare', 'cosmetic', 'makeup', 'skin'],
      'financial services': ['loan', 'credit', 'finance', 'insurance', 'mortgage', 'bank'],
    };
    
    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => text.includes(keyword))) {
        return category;
      }
    }
    
    return 'general products/services';
  }

  async generateVariations(request: AdVariationRequest): Promise<GeneratedAdVariation[]> {
    const {
      original_title = '',
      original_body,
      original_description = '',
      original_cta = 'Learn More',
      variations_count = 3,
      variation_style = 'creative',
      target_audience = 'general audience',
      campaign_objective = 'engagement',
      ad_name = '',
    } = request;

    const styleInstructions = this.getStyleInstructions(variation_style);
    const productCategory = this.inferProductCategory(ad_name, original_body, original_title);
    const bodyToUse = original_body || `Advertisement for ${productCategory}`;
    const titleToUse = original_title || ad_name || 'Product Ad';

    const prompt = `You are an expert Facebook Ads copywriter specializing in ${productCategory}.

CONTEXT: This is an ad for ${productCategory}. The ad name is "${ad_name}".

ORIGINAL AD CONTENT:
- Title: ${titleToUse}
- Body: ${bodyToUse}
- Description: ${original_description || 'Not provided'}
- Call to Action: ${original_cta}

TARGET AUDIENCE: ${target_audience || 'people interested in ' + productCategory}
CAMPAIGN OBJECTIVE: ${campaign_objective || 'lead generation'}

STYLE DIRECTION: ${styleInstructions}

CRITICAL REQUIREMENTS:
1. ALL variations MUST be about ${productCategory} - stay on topic!
2. Use industry-specific language relevant to ${productCategory}
3. Create ${variations_count} distinct variations, each testing a different angle:
   - Variation 1: Benefit-focused (what customers gain)
   - Variation 2: Problem-solving (pain points addressed)  
   - Variation 3: Social proof/trust (if applicable)
   ${variations_count > 3 ? '- Additional variations: urgency, features, or lifestyle angles' : ''}
4. Character limits are STRICT:
   * Title: 40 characters max (headline)
   * Body: 125 characters max (primary text)
   * Description: 30 characters max (link description)
5. CTAs must match: Shop Now, Learn More, Sign Up, Get Quote, Contact Us, Apply Now, Book Now

Respond with ONLY a valid JSON array of ${variations_count} variations:
[
  {
    "variation_number": 1,
    "title": "Headline about ${productCategory}",
    "body": "Body text about ${productCategory}",
    "description": "Brief description",
    "cta": "Learn More",
    "reasoning": "Strategy explanation"
  }
]`;

    try {
      console.log(`Generating ${variations_count} variations for: ${productCategory}`);
      
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are an expert Facebook Ads copywriter specializing in ${productCategory}. You ALWAYS keep the ad content relevant to the original product/service. You respond ONLY with valid JSON arrays, no additional text or markdown formatting.`,
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 2000,
      });

      const responseText = completion.choices[0]?.message?.content?.trim() || '';
      
      let cleanedResponse = responseText;
      if (responseText.startsWith('```json')) {
        cleanedResponse = responseText.replace(/```json\n?/g, '').replace(/```\n?$/g, '').trim();
      } else if (responseText.startsWith('```')) {
        cleanedResponse = responseText.replace(/```\n?/g, '').trim();
      }

      const variations: GeneratedAdVariation[] = JSON.parse(cleanedResponse);

      if (!Array.isArray(variations) || variations.length === 0) {
        throw new Error('Invalid response format from AI');
      }

      const validVariations = variations.slice(0, variations_count).map((v, index) => ({
        variation_number: index + 1,
        title: this.truncate(v.title, 40),
        body: this.truncate(v.body, 125),
        description: this.truncate(v.description, 30),
        cta: this.validateCTA(v.cta),
        reasoning: v.reasoning || 'AI-generated variation',
      }));

      console.log(`Generated ${validVariations.length} variations for ${productCategory}`);
      return validVariations;
    } catch (error: any) {
      console.error('Error generating ad variations:', error);
      throw new Error(`Failed to generate variations: ${error.message}`);
    }
  }

  private getStyleInstructions(style: string): string {
    switch (style) {
      case 'conservative':
        return 'Stay close to the original messaging. Make small improvements to wording and structure while maintaining the core message and product focus.';
      case 'aggressive':
        return 'Create bold, attention-grabbing copy with strong calls-to-action. Use urgency, scarcity, and powerful benefit statements while staying relevant to the product.';
      case 'creative':
      default:
        return 'Test different angles and hooks while staying on topic. Be creative with messaging while keeping it professional, effective, and product-relevant.';
    }
  }

  private truncate(text: string, maxLength: number): string {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength - 3) + '...' : text;
  }

  private validateCTA(cta: string): string {
    const validCTAs = [
      'Shop Now', 'Learn More', 'Sign Up', 'Download', 'Get Quote',
      'Contact Us', 'Apply Now', 'Book Now', 'Use App', 'Play Game',
      'Watch More', 'Get Offer',
    ];

    const normalizedCTA = cta.trim();
    const matchedCTA = validCTAs.find(
      (valid) => valid.toLowerCase() === normalizedCTA.toLowerCase()
    );

    return matchedCTA || 'Learn More';
  }

  async generateVariationsWithImages(request: AdVariationRequest): Promise<GeneratedAdVariation[]> {
    const textVariations = await this.generateVariations(request);
    
    if (request.use_custom_image && request.selected_images && request.selected_images.length > 0) {
      console.log(`Using ${request.selected_images.length} custom uploaded image(s)`);
      
      return textVariations.map((variation, index) => {
        const customImage = request.selected_images![index % request.selected_images!.length];
        return {
          ...variation,
          generated_image_url: customImage.url,
          image_prompt: `Custom uploaded image ${(index % request.selected_images!.length) + 1}`,
          stock_image_attribution: undefined,
        };
      });
    }
    
    if (request.use_stock_images) {
      console.log('Using stock images from Unsplash');
      
      if (request.selected_images && request.selected_images.length > 0) {
        console.log(`Using ${request.selected_images.length} user-selected images`);
        
        return textVariations.map((variation, index) => {
          const selectedImage = request.selected_images![index % request.selected_images!.length];
          return {
            ...variation,
            generated_image_url: selectedImage.url,
            image_prompt: `Stock photo from Unsplash`,
            stock_image_attribution: {
              photographer: selectedImage.photographer,
              photographer_url: selectedImage.photographer_url,
              pexels_url: selectedImage.unsplash_url || selectedImage.pexels_url || '',
            },
          };
        });
      }
      
      console.log('No images selected, falling back to automatic search');
      const stockImages = await this.generateStockImages(
        request.ad_name || '',
        request.original_title || '',
        request.original_body,
        textVariations.length
      );

      return textVariations.map((variation, index) => {
        const stockImage = stockImages[index];
        if (stockImage) {
          return {
            ...variation,
            generated_image_url: stockImage.image_url,
            image_prompt: `Stock photo from Unsplash`,
            stock_image_attribution: stockImage.attribution,
          };
        }
        return variation;
      });
    }
    
    if (!request.generate_images) {
      return textVariations;
    }

    return textVariations;
  }

  async generateStockImages(
    adName: string,
    adTitle: string,
    adBody: string,
    count: number = 3
  ): Promise<Array<{ image_url: string; attribution: { photographer: string; photographer_url: string; pexels_url: string } }>> {
    if (!stockImageService.isConfigured()) {
      console.warn('Stock image API not configured, skipping stock images');
      return [];
    }

    const keywords = stockImageService.extractKeywordsFromAdCopy(
      `${adName} ${adTitle}`, 
      adBody
    );
    
    console.log(`Searching stock images with keywords: ${keywords.join(', ')}`);

    try {
      const images = await stockImageService.getImagesForAdVariations(keywords, count);
      
      return images.map(img => ({
        image_url: img.src.large,
        attribution: {
          photographer: img.photographer,
          photographer_url: img.photographer_url,
          pexels_url: img.url,
        },
      }));
    } catch (error: any) {
      console.error('Error fetching stock images:', error);
      return [];
    }
  }
}

export const adVariationGenerator = new AdVariationGeneratorService();
