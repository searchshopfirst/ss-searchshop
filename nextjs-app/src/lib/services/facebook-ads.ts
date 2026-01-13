interface FacebookAdAccount {
  id: string;
  name: string;
  accountId: string;
  currency: string;
  status: string;
}

interface FacebookCampaign {
  id: string;
  name: string;
  status: string;
  objective: string;
  dailyBudget?: number;
  lifetimeBudget?: number;
}

interface FacebookAdSet {
  id: string;
  name: string;
  campaignId: string;
  status: string;
  targeting: Record<string, any>;
  dailyBudget?: number;
}

interface FacebookAd {
  id: string;
  name: string;
  adSetId: string;
  status: string;
  creativeId: string;
}

interface AdInsights {
  adId: string;
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  ctr: number;
  cpc: number;
  cpm: number;
  roas: number;
  dateStart: string;
  dateEnd: string;
}

interface FacebookApiError {
  message: string;
  code: number;
  errorSubcode?: number;
}

class FacebookAdsService {
  private accessToken: string;
  private apiVersion = "v19.0";
  private baseUrl = "https://graph.facebook.com";

  constructor(accessToken?: string) {
    this.accessToken = accessToken || process.env.FACEBOOK_ACCESS_TOKEN || "";
  }

  private async request<T>(
    endpoint: string,
    method: "GET" | "POST" | "DELETE" = "GET",
    body?: Record<string, any>
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}/${this.apiVersion}${endpoint}`);
    url.searchParams.set("access_token", this.accessToken);

    const options: RequestInit = {
      method,
      headers: { "Content-Type": "application/json" },
    };

    if (body && method === "POST") {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url.toString(), options);
    const data = await response.json();

    if (data.error) {
      const error = data.error as FacebookApiError;
      throw new Error(`Facebook API Error: ${error.message} (${error.code})`);
    }

    return data;
  }

  async getAdAccounts(): Promise<FacebookAdAccount[]> {
    const data = await this.request<{ data: any[] }>(
      "/me/adaccounts?fields=id,name,account_id,currency,account_status"
    );

    return data.data.map((account) => ({
      id: account.id,
      name: account.name,
      accountId: account.account_id,
      currency: account.currency,
      status: account.account_status === 1 ? "active" : "inactive",
    }));
  }

  async getCampaigns(accountId: string): Promise<FacebookCampaign[]> {
    const data = await this.request<{ data: any[] }>(
      `/${accountId}/campaigns?fields=id,name,status,objective,daily_budget,lifetime_budget`
    );

    return data.data.map((campaign) => ({
      id: campaign.id,
      name: campaign.name,
      status: campaign.status.toLowerCase(),
      objective: campaign.objective,
      dailyBudget: campaign.daily_budget
        ? parseInt(campaign.daily_budget) / 100
        : undefined,
      lifetimeBudget: campaign.lifetime_budget
        ? parseInt(campaign.lifetime_budget) / 100
        : undefined,
    }));
  }

  async getAdSets(accountId: string): Promise<FacebookAdSet[]> {
    const data = await this.request<{ data: any[] }>(
      `/${accountId}/adsets?fields=id,name,campaign_id,status,targeting,daily_budget`
    );

    return data.data.map((adset) => ({
      id: adset.id,
      name: adset.name,
      campaignId: adset.campaign_id,
      status: adset.status.toLowerCase(),
      targeting: adset.targeting,
      dailyBudget: adset.daily_budget
        ? parseInt(adset.daily_budget) / 100
        : undefined,
    }));
  }

  async getAds(accountId: string): Promise<FacebookAd[]> {
    const data = await this.request<{ data: any[] }>(
      `/${accountId}/ads?fields=id,name,adset_id,status,creative`
    );

    return data.data.map((ad) => ({
      id: ad.id,
      name: ad.name,
      adSetId: ad.adset_id,
      status: ad.status.toLowerCase(),
      creativeId: ad.creative?.id || "",
    }));
  }

  async getAdInsights(
    adId: string,
    dateRange: { since: string; until: string }
  ): Promise<AdInsights | null> {
    try {
      const data = await this.request<{ data: any[] }>(
        `/${adId}/insights?fields=impressions,clicks,spend,actions,ctr,cpc,cpm&time_range={"since":"${dateRange.since}","until":"${dateRange.until}"}`
      );

      if (!data.data || data.data.length === 0) return null;

      const insight = data.data[0];
      const conversions =
        insight.actions?.find((a: any) => a.action_type === "purchase")
          ?.value || 0;
      const spend = parseFloat(insight.spend || "0");
      const revenue = conversions * 100; // Placeholder - would need conversion value

      return {
        adId,
        impressions: parseInt(insight.impressions || "0"),
        clicks: parseInt(insight.clicks || "0"),
        spend,
        conversions: parseInt(conversions),
        ctr: parseFloat(insight.ctr || "0"),
        cpc: parseFloat(insight.cpc || "0"),
        cpm: parseFloat(insight.cpm || "0"),
        roas: spend > 0 ? revenue / spend : 0,
        dateStart: dateRange.since,
        dateEnd: dateRange.until,
      };
    } catch (error) {
      console.error(`Error fetching insights for ad ${adId}:`, error);
      return null;
    }
  }

  async getAccountInsights(
    accountId: string,
    dateRange: { since: string; until: string }
  ): Promise<AdInsights | null> {
    try {
      const data = await this.request<{ data: any[] }>(
        `/${accountId}/insights?fields=impressions,clicks,spend,actions,ctr,cpc,cpm&time_range={"since":"${dateRange.since}","until":"${dateRange.until}"}`
      );

      if (!data.data || data.data.length === 0) return null;

      const insight = data.data[0];
      const conversions =
        insight.actions?.find((a: any) => a.action_type === "purchase")
          ?.value || 0;
      const spend = parseFloat(insight.spend || "0");
      const revenue = conversions * 100;

      return {
        adId: accountId,
        impressions: parseInt(insight.impressions || "0"),
        clicks: parseInt(insight.clicks || "0"),
        spend,
        conversions: parseInt(conversions),
        ctr: parseFloat(insight.ctr || "0"),
        cpc: parseFloat(insight.cpc || "0"),
        cpm: parseFloat(insight.cpm || "0"),
        roas: spend > 0 ? revenue / spend : 0,
        dateStart: dateRange.since,
        dateEnd: dateRange.until,
      };
    } catch (error) {
      console.error(`Error fetching account insights:`, error);
      return null;
    }
  }

  calculatePerformanceScore(insights: AdInsights): number {
    let score = 50;

    if (insights.ctr > 0.02) score += 15;
    else if (insights.ctr > 0.01) score += 10;
    else if (insights.ctr < 0.005) score -= 10;

    if (insights.roas > 3) score += 20;
    else if (insights.roas > 2) score += 10;
    else if (insights.roas < 1) score -= 15;

    if (insights.cpc < 1) score += 10;
    else if (insights.cpc > 3) score -= 10;

    if (insights.conversions > 10) score += 10;
    else if (insights.conversions === 0) score -= 10;

    return Math.max(0, Math.min(100, score));
  }
}

export const facebookAdsService = new FacebookAdsService();
export type { FacebookAdAccount, FacebookCampaign, FacebookAdSet, FacebookAd, AdInsights };
