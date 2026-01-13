/**
 * Facebook Ad Creator Service
 * 
 * Provides functionality to publish ads to Facebook via the Graph API,
 * including image upload, creative creation, and ad placement.
 */

export interface CreateAdRequest {
  adAccountId: string;
  adsetId: string;
  adName: string;
  pageId: string;
  
  title: string;
  body: string;
  description: string;
  imageUrl?: string;
  imageHash?: string;
  linkUrl: string;
  callToAction: string;
  
  status?: 'ACTIVE' | 'PAUSED';
}

export interface CreateAdResponse {
  success: boolean;
  adId?: string;
  creativeId?: string;
  error?: string;
}

export class FacebookAdCreatorService {
  private baseUrl = 'https://graph.facebook.com/v21.0';
  private accessToken: string;

  constructor() {
    this.accessToken = process.env.FACEBOOK_ACCESS_TOKEN || '';
    if (!this.accessToken) {
      console.warn('Facebook Access Token not configured');
    }
  }

  isConfigured(): boolean {
    return !!this.accessToken;
  }

  async uploadImage(adAccountId: string, imageUrl: string): Promise<string> {
    try {
      const response = await fetch(
        `${this.baseUrl}/${adAccountId}/adimages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: imageUrl,
            access_token: this.accessToken,
          }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to upload image: ${error.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      const imageHash = data.images?.[Object.keys(data.images)[0]]?.hash;
      
      if (!imageHash) {
        throw new Error('No image hash returned from Facebook');
      }

      return imageHash;
    } catch (error: any) {
      console.error('Error uploading image to Facebook:', error);
      throw error;
    }
  }

  async createAdCreative(request: CreateAdRequest): Promise<string> {
    const {
      adAccountId,
      pageId,
      title,
      body,
      description,
      imageHash,
      linkUrl,
      callToAction,
    } = request;

    if (!imageHash) {
      throw new Error('Image hash is required to create ad creative');
    }

    try {
      const creativeData = {
        name: `Creative for ${request.adName}`,
        object_story_spec: {
          page_id: pageId,
          link_data: {
            image_hash: imageHash,
            link: linkUrl,
            message: body,
            name: title,
            description: description,
            call_to_action: {
              type: this.mapCallToAction(callToAction),
            },
          },
        },
        access_token: this.accessToken,
      };

      const response = await fetch(
        `${this.baseUrl}/${adAccountId}/adcreatives`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(creativeData),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to create ad creative: ${error.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      return data.id;
    } catch (error: any) {
      console.error('Error creating ad creative:', error);
      throw error;
    }
  }

  async createAd(request: CreateAdRequest, creativeId: string): Promise<string> {
    const {
      adAccountId,
      adsetId,
      adName,
      status = 'PAUSED',
    } = request;

    try {
      const adData = {
        name: adName,
        adset_id: adsetId,
        creative: {
          creative_id: creativeId,
        },
        status: status,
        access_token: this.accessToken,
      };

      const response = await fetch(
        `${this.baseUrl}/${adAccountId}/ads`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(adData),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to create ad: ${error.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      return data.id;
    } catch (error: any) {
      console.error('Error creating ad:', error);
      throw error;
    }
  }

  async createFullAd(request: CreateAdRequest): Promise<CreateAdResponse> {
    try {
      let imageHash = request.imageHash;

      if (!imageHash && request.imageUrl) {
        console.log('Uploading image to Facebook...');
        imageHash = await this.uploadImage(request.adAccountId, request.imageUrl);
      }

      if (!imageHash) {
        return {
          success: false,
          error: 'No image hash or image URL provided',
        };
      }

      console.log('Creating ad creative...');
      const creativeId = await this.createAdCreative({
        ...request,
        imageHash,
      });

      console.log('Creating ad...');
      const adId = await this.createAd(request, creativeId);

      return {
        success: true,
        adId,
        creativeId,
      };
    } catch (error: any) {
      console.error('Error creating full ad:', error);
      return {
        success: false,
        error: error.message || 'Unknown error',
      };
    }
  }

  async getPageId(adAccountId: string): Promise<string> {
    try {
      const response = await fetch(
        `${this.baseUrl}/${adAccountId}?fields=owner&access_token=${this.accessToken}`
      );

      if (!response.ok) {
        throw new Error('Failed to get page ID from Facebook');
      }

      const data = await response.json();
      return data.owner?.id || '';
    } catch (error) {
      console.error('Error getting page ID:', error);
      throw error;
    }
  }

  private mapCallToAction(cta: string): string {
    const ctaMap: { [key: string]: string } = {
      'Shop Now': 'SHOP_NOW',
      'Learn More': 'LEARN_MORE',
      'Sign Up': 'SIGN_UP',
      'Download': 'DOWNLOAD',
      'Get Quote': 'GET_QUOTE',
      'Contact Us': 'CONTACT_US',
      'Apply Now': 'APPLY_NOW',
      'Book Now': 'BOOK_NOW',
      'Use App': 'USE_APP',
      'Play Game': 'PLAY_GAME',
      'Watch More': 'WATCH_MORE',
      'Get Offer': 'GET_OFFER',
    };

    return ctaMap[cta] || 'LEARN_MORE';
  }
}

export const facebookAdCreator = new FacebookAdCreatorService();
