/**
 * AI Insights Service
 * 
 * Provides AI-powered strategic insights using OpenAI GPT-4o-mini
 * for Facebook Ads performance analysis and recommendations.
 */

import { PerformanceScore } from './facebook-scoring';

interface AIInsightRequest {
  campaign_scores: PerformanceScore[];
  adset_scores: PerformanceScore[];
  ad_scores: PerformanceScore[];
  time_window: string;
  account_summary?: {
    total_spend: number;
    total_conversions: number;
    avg_roas: number;
  };
}

interface AIInsight {
  id: string;
  title: string;
  insight: string;
  category: 'strategy' | 'optimization' | 'opportunity' | 'warning';
  confidence: 'high' | 'medium' | 'low';
  actionable_steps: string[];
}

export interface Recommendation {
  id: string;
  type: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  impact: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  reasoning: string;
  estimated_impact: string;
  object_type: string;
  created_at: Date;
}

export class AIInsightsService {
  private apiKey: string;
  private baseURL: string;

  constructor() {
    // Use Replit AI Integrations for OpenAI access (no separate API key needed)
    this.baseURL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || 'https://api.openai.com/v1';
    this.apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY || '';
    if (!this.apiKey) {
      console.warn('OpenAI API not configured - AI insights will be disabled');
    }
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  async generateInsights(data: AIInsightRequest): Promise<AIInsight[]> {
    if (!this.apiKey) {
      return this.getFallbackInsights(data);
    }

    try {
      const prompt = this.buildPrompt(data);
      
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are an expert Facebook Ads marketing strategist. Analyze performance data and provide actionable insights. Be concise, specific, and focus on ROI impact. Return insights as valid JSON only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.7,
          max_tokens: 1500,
        }),
      });

      if (!response.ok) {
        console.error('OpenAI API error:', await response.text());
        return this.getFallbackInsights(data);
      }

      const result = await response.json();
      const content = result.choices[0]?.message?.content;

      if (!content) {
        return this.getFallbackInsights(data);
      }

      const insights = this.parseAIResponse(content);
      return insights;
    } catch (error) {
      console.error('AI insights generation failed:', error);
      return this.getFallbackInsights(data);
    }
  }

  private buildPrompt(data: AIInsightRequest): string {
    const { campaign_scores, adset_scores, ad_scores, time_window, account_summary } = data;

    const topCampaigns = campaign_scores.slice(0, 3);
    const bottomCampaigns = campaign_scores.slice(-3);
    const avgScore = campaign_scores.length > 0 
      ? campaign_scores.reduce((sum, c) => sum + c.overall_score, 0) / campaign_scores.length 
      : 0;

    return `Analyze this Facebook Ads account performance for the ${time_window} period:

ACCOUNT SUMMARY:
- Total Campaigns: ${campaign_scores.length}
- Total Ad Sets: ${adset_scores.length}
- Total Ads: ${ad_scores.length}
- Average Campaign Score: ${avgScore.toFixed(1)}/100
${account_summary ? `- Total Spend: $${account_summary.total_spend.toFixed(2)}
- Total Conversions: ${account_summary.total_conversions}
- Average ROAS: ${account_summary.avg_roas.toFixed(2)}x` : ''}

TOP PERFORMERS:
${topCampaigns.map((c, i) => `${i + 1}. "${c.object_name}" - Score: ${c.overall_score}, ROAS: ${Number(c.roas || 0).toFixed(2)}x, CPC: $${Number(c.cpc || 0).toFixed(2)}, CTR: ${Number(c.ctr || 0).toFixed(2)}%`).join('\n')}

BOTTOM PERFORMERS:
${bottomCampaigns.map((c, i) => `${i + 1}. "${c.object_name}" - Score: ${c.overall_score}, ROAS: ${Number(c.roas || 0).toFixed(2)}x, CPC: $${Number(c.cpc || 0).toFixed(2)}, CTR: ${Number(c.ctr || 0).toFixed(2)}%`).join('\n')}

PERFORMANCE DISTRIBUTION:
- Top Performers (85-100): ${campaign_scores.filter(c => c.performance_tier === 'top_performer').length}
- High Performers (70-84): ${campaign_scores.filter(c => c.performance_tier === 'high_performer').length}
- Average (50-69): ${campaign_scores.filter(c => c.performance_tier === 'average').length}
- Below Average (30-49): ${campaign_scores.filter(c => c.performance_tier === 'below_average').length}
- Poor (0-29): ${campaign_scores.filter(c => c.performance_tier === 'poor').length}

Generate 3-5 strategic insights in this exact JSON format:
{
  "insights": [
    {
      "id": "unique_id",
      "title": "Brief title (max 60 chars)",
      "insight": "Detailed insight (2-3 sentences)",
      "category": "strategy|optimization|opportunity|warning",
      "confidence": "high|medium|low",
      "actionable_steps": ["Step 1", "Step 2", "Step 3"]
    }
  ]
}

Focus on:
1. Strategic patterns across all campaigns
2. Specific optimization opportunities
3. Budget allocation insights
4. Creative/targeting recommendations
5. Risk mitigation for underperformers

Be specific with numbers and campaign names. Make every insight actionable.`;
  }

  private parseAIResponse(content: string): AIInsight[] {
    try {
      const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);
      
      if (parsed.insights && Array.isArray(parsed.insights)) {
        return parsed.insights;
      }
      
      return [];
    } catch (error) {
      console.error('Failed to parse AI response:', error);
      return [];
    }
  }

  private getFallbackInsights(data: AIInsightRequest): AIInsight[] {
    const insights: AIInsight[] = [];
    const { campaign_scores } = data;

    if (campaign_scores.length === 0) {
      return [];
    }

    const topPerformers = campaign_scores.filter(c => c.performance_tier === 'top_performer');
    const poorPerformers = campaign_scores.filter(c => c.performance_tier === 'poor');

    if (topPerformers.length > 0 && poorPerformers.length > 0) {
      insights.push({
        id: 'fallback_1',
        title: 'Significant Performance Gap Detected',
        insight: `You have ${topPerformers.length} top performing campaigns and ${poorPerformers.length} poor performers. This presents an opportunity to reallocate budget for better ROI.`,
        category: 'opportunity',
        confidence: 'high',
        actionable_steps: [
          'Review budget allocation across campaigns',
          'Consider shifting 20-30% of budget from poor performers to top performers',
          'Test similar targeting and creative from top performers in new campaigns',
        ],
      });
    }

    const avgCPC = campaign_scores.length > 0 
      ? campaign_scores.reduce((sum, c) => sum + c.cpc, 0) / campaign_scores.length 
      : 0;
    const highCPCCampaigns = campaign_scores.filter(c => c.cpc > avgCPC * 1.5);

    if (highCPCCampaigns.length > 0) {
      insights.push({
        id: 'fallback_2',
        title: 'Cost Efficiency Opportunity',
        insight: `${highCPCCampaigns.length} campaigns have CPC 50% above account average ($${avgCPC.toFixed(2)}). Optimizing these could significantly reduce costs.`,
        category: 'optimization',
        confidence: 'high',
        actionable_steps: [
          'Review targeting to ensure audience relevance',
          'Test lower bid strategies on high-CPC campaigns',
          'Improve ad quality scores through better creative',
        ],
      });
    }

    return insights;
  }

  async generateStrategicRecommendation(
    context: string,
    data: any
  ): Promise<Recommendation | null> {
    if (!this.apiKey) {
      return null;
    }

    try {
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are a Facebook Ads expert. Generate a specific, actionable recommendation based on the data provided. Be concise and focus on impact.',
            },
            {
              role: 'user',
              content: `${context}\n\nData: ${JSON.stringify(data)}\n\nGenerate ONE strategic recommendation with title, description, and reasoning.`,
            },
          ],
          temperature: 0.7,
          max_tokens: 300,
        }),
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();
      const content = result.choices[0]?.message?.content;

      if (!content) {
        return null;
      }

      return {
        id: `ai_${Date.now()}`,
        type: 'strategic_insight',
        priority: 'medium',
        impact: 'high',
        title: 'AI Strategic Insight',
        description: content.substring(0, 200),
        reasoning: content,
        estimated_impact: 'Based on AI analysis of account patterns',
        object_type: 'account',
        created_at: new Date(),
      };
    } catch (error) {
      console.error('Failed to generate AI recommendation:', error);
      return null;
    }
  }
}

export const aiInsightsService = new AIInsightsService();
