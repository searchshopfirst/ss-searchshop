/**
 * Facebook Marketing API Service
 * 
 * Provides integration with Facebook Graph API v21.0 for ad account management,
 * campaign/ad set/ad retrieval, insights fetching, and status updates.
 */

export class FacebookService {
  private baseUrl = 'https://graph.facebook.com/v21.0';

  private get appId(): string {
    return process.env.FACEBOOK_APP_ID || '';
  }

  private get appSecret(): string {
    return process.env.FACEBOOK_APP_SECRET || '';
  }

  private get accessToken(): string {
    return process.env.FACEBOOK_ACCESS_TOKEN || '';
  }

  constructor() {
    // Credentials are now read dynamically via getters
  }

  isConfigured(): boolean {
    const configured = !!(this.appId && this.appSecret && this.accessToken);
    console.log('[Facebook API] isConfigured check:', { 
      hasAppId: !!this.appId, 
      hasAppSecret: !!this.appSecret, 
      hasAccessToken: !!this.accessToken,
      result: configured 
    });
    return configured;
  }

  private async retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    initialDelay: number = 1000
  ): Promise<T> {
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error: any) {
        lastError = error;
        
        const isRateLimit = error.message?.includes('User request limit reached') ||
                           error.message?.includes('rate limit');
        
        if (isRateLimit && attempt < maxRetries) {
          const delay = initialDelay * Math.pow(2, attempt);
          console.log(`Rate limit hit, waiting ${delay}ms before retry ${attempt + 1}/${maxRetries}...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        } else {
          throw error;
        }
      }
    }
    
    throw lastError;
  }

  async getAdAccounts() {
    try {
      if (!this.isConfigured()) {
        console.log('[Facebook API] Not configured - missing credentials');
        return [];
      }

      const fields = ['id', 'name', 'account_id', 'currency', 'timezone_name', 'account_status'];
      const url = `${this.baseUrl}/me/adaccounts?fields=${fields.join(',')}&access_token=${this.accessToken}`;
      console.log('[Facebook API] Fetching ad accounts...');
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (!response.ok) {
        console.error('[Facebook API] Error response:', JSON.stringify(data));
        throw new Error(`Facebook API error: ${data.error?.message || 'Unknown error'}`);
      }
      
      console.log(`[Facebook API] Found ${data.data?.length || 0} ad accounts`);
      return data.data || [];
    } catch (error: any) {
      console.error('[Facebook API] Error fetching ad accounts:', error.message);
      throw error;
    }
  }

  async getCampaigns(adAccountId: string, params: any = {}) {
    try {
      const fields = [
        'id', 'name', 'objective', 'status', 'daily_budget', 'lifetime_budget',
        'start_time', 'stop_time', 'created_time', 'updated_time'
      ];
      const queryParams = new URLSearchParams({
        fields: fields.join(','),
        access_token: this.accessToken,
        limit: params.limit || '100'
      });
      if (params.filtering) {
        queryParams.append('filtering', params.filtering);
      }
      const response = await fetch(`${this.baseUrl}/${adAccountId}/campaigns?${queryParams}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`);
      }
      const data = await response.json();
      return data.data || [];
    } catch (error: any) {
      console.error('Error fetching campaigns:', error);
      throw error;
    }
  }

  async getAdSets(campaignId: string) {
    return this.retryWithBackoff(async () => {
      const fields = [
        'id', 'name', 'status', 'effective_status', 'configured_status',
        'daily_budget', 'lifetime_budget', 'bid_amount', 'billing_event',
        'optimization_goal', 'targeting', 'promoted_object', 'attribution_spec',
        'destination_type', 'pacing_type', 'bid_strategy', 'budget_remaining',
        'campaign_id', 'start_time', 'end_time', 'created_time', 'updated_time',
        'lifetime_imps', 'adset_schedule', 'bid_adjustments', 'frequency_control_specs'
      ];
      const queryParams = new URLSearchParams({
        fields: fields.join(','),
        access_token: this.accessToken,
        limit: '100'
      });
      const response = await fetch(`${this.baseUrl}/${campaignId}/adsets?${queryParams}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`);
      }
      const data = await response.json();
      return data.data || [];
    });
  }

  async getAds(adSetId: string) {
    return this.retryWithBackoff(async () => {
      const fields = [
        'id', 'name', 'status', 'effective_status', 'configured_status',
        'adset_id', 'campaign_id', 'bid_amount', 'bid_type',
        'conversion_specs', 'tracking_specs',
        'creative{id,name,title,body,image_url,image_hash,thumbnail_url,video_id,call_to_action_type,link_url,link_destination_display_url,url_tags,effective_object_story_id,object_type,object_story_id,object_url,instagram_permalink_url,instagram_actor_id,effective_instagram_media_id,object_story_spec{link_data{picture,message,name,description,caption,link,call_to_action}},asset_feed_spec,product_set_id,template_url,actor_id,authorization_category}',
        'preview_shareable_link', 'ad_review_feedback', 'adlabels',
        'recommendations', 'source_ad_id', 'issues_info',
        'created_time', 'updated_time'
      ];
      const queryParams = new URLSearchParams({
        fields: fields.join(','),
        access_token: this.accessToken,
        limit: '100'
      });
      const response = await fetch(`${this.baseUrl}/${adSetId}/ads?${queryParams}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`);
      }
      const data = await response.json();
      return data.data || [];
    });
  }

  async getInsights(objectId: string, datePreset: string = 'last_30d', level: string = 'campaign') {
    const fields = [
      'impressions', 'clicks', 'unique_clicks', 'spend', 'reach', 'frequency',
      'cpm', 'cpc', 'cpp', 'ctr', 'unique_ctr', 'actions', 'action_values',
      'cost_per_action_type', 'conversions', 'cost_per_conversion',
      'purchase_roas', 'website_purchase_roas', 'mobile_app_purchase_roas',
      'video_play_actions', 'video_p25_watched_actions', 'video_p50_watched_actions',
      'video_p75_watched_actions', 'video_p100_watched_actions',
      'cost_per_unique_click', 'cost_per_inline_link_click', 'inline_link_clicks',
      'inline_link_click_ctr', 'cost_per_inline_post_engagement', 'inline_post_engagement',
      'engagement_rate_ranking', 'quality_ranking', 'conversion_rate_ranking',
      'video_avg_time_watched_actions', 'video_thruplay_watched_actions',
      'canvas_avg_view_time', 'canvas_avg_view_percent',
      'social_spend', 'unique_inline_link_clicks', 'unique_inline_link_click_ctr',
      'outbound_clicks', 'unique_outbound_clicks',
      'cost_per_thruplay', 'cost_per_unique_inline_link_click',
      'cost_per_unique_outbound_click', 'date_start', 'date_stop'
    ];

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    const timeRange = JSON.stringify({
      since: startDate.toISOString().split('T')[0],
      until: endDate.toISOString().split('T')[0]
    });

    const queryParams = new URLSearchParams({
      fields: fields.join(','),
      access_token: this.accessToken,
      time_range: timeRange,
      time_increment: '1',
      level: level,
      action_attribution_windows: JSON.stringify(['7d_click', '1d_view'])
    });

    const response = await fetch(`${this.baseUrl}/${objectId}/insights?${queryParams}`);
    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    let insights = data.data || [];
    
    let nextPage = data.paging?.next;
    let pageCount = 1;
    
    while (nextPage && pageCount < 10) {
      const nextResponse = await fetch(nextPage);
      if (!nextResponse.ok) break;
      const nextData = await nextResponse.json();
      insights = insights.concat(nextData.data || []);
      nextPage = nextData.paging?.next;
      pageCount++;
    }
    
    return insights;
  }

  async updateAdStatus(adId: string, status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED') {
    const response = await fetch(`${this.baseUrl}/${adId}?access_token=${this.accessToken}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`);
    }
    return response.json();
  }

  async getAdAccountPages(adAccountId: string): Promise<Array<{ id: string; name: string }>> {
    const response = await fetch(
      `${this.baseUrl}/${adAccountId}/promote_pages?fields=id,name&access_token=${this.accessToken}`
    );
    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`);
    }
    const data = await response.json();
    return data.data || [];
  }

  async getPostData(postId: string) {
    try {
      const response = await fetch(
        `${this.baseUrl}/${postId}?fields=message,name,description,caption,link&access_token=${this.accessToken}`
      );
      if (!response.ok) return null;
      return response.json();
    } catch (error) {
      console.error('Error fetching post data:', error);
      return null;
    }
  }

  async getAdCreativeDetails(adId: string): Promise<{ pageId?: string; objectStorySpec?: any }> {
    try {
      const response = await fetch(
        `${this.baseUrl}/${adId}?fields=creative{object_story_spec,effective_object_story_id}&access_token=${this.accessToken}`
      );
      if (!response.ok) {
        return {};
      }
      const data = await response.json();
      const creative = data.creative;
      
      if (creative?.object_story_spec?.page_id) {
        return { 
          pageId: creative.object_story_spec.page_id,
          objectStorySpec: creative.object_story_spec 
        };
      }
      
      return {};
    } catch (error) {
      console.error('Error fetching ad creative details:', error);
      return {};
    }
  }
}

export const facebookService = new FacebookService();
