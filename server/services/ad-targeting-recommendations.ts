import { pool } from '../db';

export interface TargetingRecommendation {
  audience: {
    suggested: string;
    reasoning: string;
    confidence: 'high' | 'medium' | 'low';
    examples: string[];
    activeCount?: number;
    totalCount?: number;
  };
  objective: {
    suggested: string;
    reasoning: string;
    confidence: 'high' | 'medium' | 'low';
    topPerformers: Array<{
      adName: string;
      objective: string;
      score: number;
      conversions: number;
      status: string;
    }>;
    activeCount?: number;
    totalCount?: number;
  };
}

export class AdTargetingRecommendationsService {
  async getRecommendationsForAd(
    tenantId: string,
    adId: string,
    timeWindow: '3d' | '7d' | '30d' = '7d'
  ): Promise<TargetingRecommendation> {
    const topPerformers = await this.getTopPerformingAds(tenantId, timeWindow);
    
    const audienceRecommendation = await this.analyzeAudiencePatterns(
      tenantId,
      topPerformers,
      timeWindow
    );
    
    const objectiveRecommendation = await this.analyzeObjectivePatterns(
      tenantId,
      topPerformers,
      timeWindow
    );
    
    return {
      audience: audienceRecommendation,
      objective: objectiveRecommendation,
    };
  }
  
  private async getTopPerformingAds(
    tenantId: string,
    timeWindow: '3d' | '7d' | '30d'
  ) {
    const result = await pool.query(`
      SELECT 
        s.entity_id as ad_id,
        s.score as overall_score,
        s.tier as performance_tier,
        s.efficiency_score,
        m.conversions,
        m.spend,
        m.ctr,
        m.cpa,
        m.roas,
        a.ad_name,
        a.fb_adset_id as adset_id,
        a.campaign_id,
        a.status,
        a.effective_status
      FROM marketing.fb_performance_scores s
      JOIN marketing.fb_aggregated_metrics m 
        ON s.entity_id = m.object_id 
        AND s.entity_type = m.object_type
        AND s.time_window = m.time_window
      JOIN marketing.fb_ads a ON s.entity_id = a.ad_id
      WHERE s.tenant_id = $1
        AND s.entity_type = 'ad'
        AND s.time_window = $2
        AND s.score >= 70
        AND m.conversions > 0
        AND m.spend > 50
      ORDER BY s.score DESC, m.conversions DESC
      LIMIT 10
    `, [tenantId, timeWindow]);
    
    return result.rows;
  }
  
  private async analyzeAudiencePatterns(
    tenantId: string,
    topPerformers: any[],
    timeWindow: string
  ) {
    if (topPerformers.length === 0) {
      return {
        suggested: '',
        reasoning: 'Analyze your top-performing ads to get intelligent audience recommendations.',
        confidence: 'low' as const,
        examples: [],
        activeCount: 0,
        totalCount: 0
      };
    }
    
    // Count active vs total ads
    const activeCount = topPerformers.filter(ad => 
      ad.effective_status === 'ACTIVE' || ad.status === 'ACTIVE'
    ).length;
    const totalCount = topPerformers.length;
    
    const adsetIds = topPerformers.map(ad => ad.adset_id);
    
    const targetingData = await pool.query(`
      SELECT 
        adset_id,
        adset_name,
        targeting,
        optimization_goal
      FROM marketing.fb_ad_sets
      WHERE tenant_id = $1
        AND adset_id = ANY($2)
    `, [tenantId, adsetIds]);
    
    const patterns = this.extractAudiencePatterns(targetingData.rows, topPerformers);
    
    return {
      suggested: patterns.suggestion,
      reasoning: patterns.reasoning,
      confidence: patterns.confidence,
      examples: patterns.examples,
      activeCount,
      totalCount
    };
  }
  
  private extractAudiencePatterns(adSets: any[], topPerformers: any[]) {
    const interests: string[] = [];
    const behaviors: string[] = [];
    const customAudiences: string[] = [];
    const ageRanges: Array<{ min: number; max: number }> = [];
    const genders: number[] = [];
    const examples: string[] = [];
    
    for (const adset of adSets) {
      const targeting = adset.targeting;
      if (!targeting) continue;
      
      const performer = topPerformers.find(p => p.adset_id === adset.adset_id);
      if (!performer) continue;
      
      if (targeting.interests && targeting.interests.length > 0) {
        targeting.interests.forEach((interest: any) => {
          const name = interest.name || interest;
          if (name && !interests.includes(name)) {
            interests.push(name);
          }
        });
      }
      
      if (targeting.behaviors && targeting.behaviors.length > 0) {
        targeting.behaviors.forEach((behavior: any) => {
          const name = behavior.name || behavior;
          if (name && !behaviors.includes(name)) {
            behaviors.push(name);
          }
        });
      }
      
      if (targeting.custom_audiences && targeting.custom_audiences.length > 0) {
        targeting.custom_audiences.forEach((audience: any) => {
          const name = audience.name || audience;
          if (name && !customAudiences.includes(name)) {
            customAudiences.push(name);
          }
        });
      }
      
      if (targeting.age_min && targeting.age_max) {
        ageRanges.push({ min: targeting.age_min, max: targeting.age_max });
      }
      
      if (targeting.genders && targeting.genders.length > 0) {
        genders.push(...targeting.genders);
      }
      
      const score = performer.overall_score;
      const conversions = performer.conversions;
      examples.push(
        `"${adset.adset_name}" (Score: ${score}/100, ${Math.round(conversions)} conversions)`
      );
    }
    
    let suggestion = '';
    let reasoning = '';
    let confidence: 'high' | 'medium' | 'low' = 'medium';
    
    if (customAudiences.length > 0) {
      suggestion = `Custom audiences like: ${customAudiences.slice(0, 2).join(', ')}`;
      reasoning = `${customAudiences.length} of your top-performing ad sets use custom audiences, which typically convert 2-3x better than cold audiences due to existing brand familiarity.`;
      confidence = 'high';
    } else if (interests.length >= 3) {
      suggestion = `People interested in: ${interests.slice(0, 3).join(', ')}`;
      reasoning = `Your best ads target audiences with these ${interests.length} interests. Interest-based targeting helps reach engaged users who are already passionate about related topics.`;
      confidence = 'high';
    } else if (behaviors.length >= 2) {
      suggestion = `Users with behaviors: ${behaviors.slice(0, 2).join(', ')}`;
      reasoning = `${behaviors.length} behavioral targeting attributes appear consistently in your top performers. Behavioral targeting captures users based on purchase intent and past actions.`;
      confidence = 'medium';
    } else if (ageRanges.length > 0) {
      const avgMin = Math.round(ageRanges.reduce((sum, r) => sum + r.min, 0) / ageRanges.length);
      const avgMax = Math.round(ageRanges.reduce((sum, r) => sum + r.max, 0) / ageRanges.length);
      suggestion = `Adults aged ${avgMin}-${avgMax}`;
      reasoning = `Your top performers consistently target the ${avgMin}-${avgMax} age range. This demographic shows the strongest engagement and conversion rates for your offer.`;
      confidence = 'medium';
    } else {
      suggestion = 'Broad audience targeting';
      reasoning = `Your best ads use broad targeting, allowing Facebook's algorithm to find the right people. This works well when you have strong creative and a clear value proposition.`;
      confidence = 'low';
    }
    
    return {
      suggestion,
      reasoning,
      confidence,
      examples: examples.slice(0, 3)
    };
  }
  
  private async analyzeObjectivePatterns(
    tenantId: string,
    topPerformers: any[],
    timeWindow: string
  ) {
    if (topPerformers.length === 0) {
      return {
        suggested: '',
        reasoning: 'No high-performing ads found in this time period.',
        confidence: 'low' as const,
        topPerformers: [],
        activeCount: 0,
        totalCount: 0
      };
    }
    
    // Count active vs total ads
    const activeCount = topPerformers.filter(ad => 
      ad.effective_status === 'ACTIVE' || ad.status === 'ACTIVE'
    ).length;
    const totalCount = topPerformers.length;
    
    const campaignIds = topPerformers.map(ad => ad.campaign_id);
    
    const campaignData = await pool.query(`
      SELECT 
        campaign_id,
        campaign_name,
        objective
      FROM marketing.fb_campaigns
      WHERE tenant_id = $1
        AND campaign_id = ANY($2)
    `, [tenantId, campaignIds]);
    
    const objectiveCounts: Record<string, number> = {};
    const objectiveScores: Record<string, number[]> = {};
    const objectiveConversions: Record<string, number[]> = {};
    const objectiveExamples: Record<string, any[]> = {};
    
    for (const campaign of campaignData.rows) {
      const objective = campaign.objective || 'UNKNOWN';
      
      const adsForCampaign = topPerformers.filter(
        ad => ad.campaign_id === campaign.campaign_id
      );
      
      for (const ad of adsForCampaign) {
        objectiveCounts[objective] = (objectiveCounts[objective] || 0) + 1;
        
        if (!objectiveScores[objective]) {
          objectiveScores[objective] = [];
          objectiveConversions[objective] = [];
          objectiveExamples[objective] = [];
        }
        
        objectiveScores[objective].push(ad.overall_score);
        objectiveConversions[objective].push(ad.conversions);
        
        if (objectiveExamples[objective].length < 3) {
          const isActive = ad.effective_status === 'ACTIVE' || ad.status === 'ACTIVE';
          objectiveExamples[objective].push({
            adName: ad.ad_name,
            objective: this.formatObjective(objective),
            score: ad.overall_score,
            conversions: Math.round(ad.conversions),
            status: isActive ? 'Active' : 'Inactive'
          });
        }
      }
    }
    
    const sortedObjectives = Object.entries(objectiveCounts)
      .sort((a, b) => b[1] - a[1]);
    
    if (sortedObjectives.length === 0) {
      return {
        suggested: '',
        reasoning: 'Unable to determine campaign objectives from your top performers.',
        confidence: 'low' as const,
        topPerformers: [],
        activeCount: 0,
        totalCount: 0
      };
    }
    
    const topObjective = sortedObjectives[0][0];
    const count = sortedObjectives[0][1];
    const avgScore = objectiveScores[topObjective].reduce((a, b) => a + b, 0) / objectiveScores[topObjective].length;
    const totalConversions = objectiveConversions[topObjective].reduce((a, b) => a + b, 0);
    
    const confidence: 'high' | 'medium' | 'low' = count >= 5 ? 'high' : count >= 3 ? 'medium' : 'low';
    
    const reasoning = this.getObjectiveReasoning(
      topObjective,
      count,
      Math.round(avgScore),
      Math.round(totalConversions)
    );
    
    return {
      suggested: this.formatObjective(topObjective),
      reasoning,
      confidence,
      topPerformers: objectiveExamples[topObjective] || [],
      activeCount,
      totalCount
    };
  }
  
  private formatObjective(objective: string): string {
    const mapping: Record<string, string> = {
      'OUTCOME_LEADS': 'Lead generation',
      'OUTCOME_SALES': 'Sales / Conversions',
      'OUTCOME_ENGAGEMENT': 'Engagement',
      'OUTCOME_AWARENESS': 'Brand awareness',
      'OUTCOME_TRAFFIC': 'Traffic',
      'LINK_CLICKS': 'Link clicks',
      'CONVERSIONS': 'Conversions',
      'LEAD_GENERATION': 'Lead generation',
      'BRAND_AWARENESS': 'Brand awareness',
      'REACH': 'Reach',
      'MESSAGES': 'Messages',
      'VIDEO_VIEWS': 'Video views',
      'POST_ENGAGEMENT': 'Post engagement'
    };
    
    return mapping[objective] || objective.replace(/_/g, ' ').toLowerCase();
  }
  
  private getObjectiveReasoning(
    objective: string,
    count: number,
    avgScore: number,
    totalConversions: number
  ): string {
    const formattedObjective = this.formatObjective(objective);
    
    let reasoning = `${count} of your top-performing ads use "${formattedObjective}" campaigns (avg score: ${avgScore}/100, ${totalConversions} total conversions). `;
    
    const objectiveInsights: Record<string, string> = {
      'OUTCOME_LEADS': 'Lead generation campaigns optimize for form submissions and are ideal when you want to build a prospect database before making a sale.',
      'LEAD_GENERATION': 'Lead generation campaigns optimize for form submissions and are ideal when you want to build a prospect database before making a sale.',
      'OUTCOME_SALES': 'Sales campaigns optimize for purchases and work best when you have pixel tracking and a clear conversion event.',
      'CONVERSIONS': 'Conversion campaigns optimize for specific actions and work best when you have pixel tracking and a clear conversion event.',
      'OUTCOME_ENGAGEMENT': 'Engagement campaigns maximize likes, comments, and shares - great for building social proof and brand affinity.',
      'POST_ENGAGEMENT': 'Engagement campaigns maximize likes, comments, and shares - great for building social proof and brand affinity.',
      'OUTCOME_TRAFFIC': 'Traffic campaigns drive link clicks to your website - ideal for warming up cold audiences before asking for a conversion.',
      'LINK_CLICKS': 'Traffic campaigns drive link clicks to your website - ideal for warming up cold audiences before asking for a conversion.',
      'OUTCOME_AWARENESS': 'Awareness campaigns maximize reach and impressions - best for introducing your brand to new audiences.',
      'BRAND_AWARENESS': 'Awareness campaigns maximize reach and impressions - best for introducing your brand to new audiences.',
      'REACH': 'Reach campaigns maximize the number of people who see your ad - efficient for local businesses or time-sensitive promotions.',
    };
    
    reasoning += objectiveInsights[objective] || 'This objective aligns well with your business goals based on past performance.';
    
    return reasoning;
  }
}

export const adTargetingRecommendationsService = new AdTargetingRecommendationsService();
