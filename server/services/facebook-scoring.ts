import { pool } from '../db';

/**
 * Performance Tier Definitions
 */
export type PerformanceTier = 'top_performer' | 'high_performer' | 'average' | 'below_average' | 'poor';

export interface PerformanceScore {
  object_id: string;
  object_name: string;
  object_type: 'campaign' | 'adset' | 'ad';
  time_window: '3d' | '7d' | '30d';
  status: string;
  
  // Composite Score (0-100)
  overall_score: number;
  performance_tier: PerformanceTier;
  
  // Component Scores
  efficiency_score: number;  // Based on CPC, CPM, CPA (lower is better)
  performance_score: number; // Based on CTR, Conv Rate, ROAS (higher is better)
  quality_score: number;     // Based on Facebook rankings
  volume_score: number;      // Based on impressions, spend, conversions
  
  // Rankings (within account for this time window)
  rank_overall: number;
  rank_efficiency: number;
  rank_performance: number;
  
  // Key Metrics
  spend: number;
  conversions: number;
  cpc: number;
  cpm: number;
  cpa: number;
  ctr: number;
  conversion_rate: number;
  roas: number;
  
  // Insights
  top_strength: string | null;
  top_weakness: string | null;
  recommendations: string[];
}

/**
 * Facebook Performance Scoring Service
 * Calculates multi-factor performance scores for campaigns, ad sets, and ads
 */
export class FacebookScoringService {
  
  /**
   * Calculate performance score for a single object
   */
  async calculateScore(
    tenantId: string,
    objectId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    timeWindow: '3d' | '7d' | '30d'
  ): Promise<PerformanceScore | null> {
    
    // Get aggregated metrics
    const metrics = await this.getAggregatedMetrics(tenantId, objectId, objectType, timeWindow);
    if (!metrics) {
      return null;
    }
    
    // Calculate conversion_rate from conversions and clicks
    metrics.conversion_rate = metrics.clicks > 0 
      ? (metrics.conversions / metrics.clicks) * 100 
      : 0;
    
    // Get Facebook quality rankings (for ads only)
    const qualityRankings = objectType === 'ad' 
      ? await this.getQualityRankings(tenantId, objectId)
      : null;
    
    // Get account-level context for normalization
    const accountContext = await this.getAccountContext(tenantId, objectType, timeWindow);
    
    // Calculate component scores
    const efficiencyScore = this.calculateEfficiencyScore(metrics, accountContext);
    const performanceScore = this.calculatePerformanceScore(metrics, accountContext);
    const qualityScore = this.calculateQualityScore(qualityRankings);
    const volumeScore = this.calculateVolumeScore(metrics, accountContext);
    
    // Calculate weighted overall score
    const overallScore = (
      efficiencyScore * 0.35 +
      performanceScore * 0.35 +
      qualityScore * 0.20 +
      volumeScore * 0.10
    );
    
    // Determine performance tier
    const performanceTier = this.getPerformanceTier(overallScore);
    
    // Generate insights
    const { topStrength, topWeakness } = this.identifyStrengthsWeaknesses({
      efficiency_score: efficiencyScore,
      performance_score: performanceScore,
      quality_score: qualityScore,
      volume_score: volumeScore,
    });
    
    const recommendations = this.generateRecommendations(metrics, qualityRankings, {
      efficiency_score: efficiencyScore,
      performance_score: performanceScore,
      quality_score: qualityScore,
    });
    
    return {
      object_id: objectId,
      object_name: '', // Will be filled in getRankedObjects
      object_type: objectType,
      time_window: timeWindow,
      status: '', // Will be filled in getRankedObjects
      overall_score: Math.round(overallScore),
      performance_tier: performanceTier,
      efficiency_score: Math.round(efficiencyScore),
      performance_score: Math.round(performanceScore),
      quality_score: Math.round(qualityScore),
      volume_score: Math.round(volumeScore),
      rank_overall: 0, // Will be calculated in getRankedObjects
      rank_efficiency: 0,
      rank_performance: 0,
      spend: metrics.spend || 0,
      conversions: metrics.conversions || 0,
      cpc: metrics.cpc,
      cpm: metrics.cpm,
      cpa: metrics.cpa,
      ctr: metrics.ctr,
      conversion_rate: metrics.conversion_rate,
      roas: metrics.roas,
      top_strength: topStrength,
      top_weakness: topWeakness,
      recommendations,
    };
  }
  
  /**
   * Get ranked list of objects with scores
   */
  async getRankedObjects(
    tenantId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    timeWindow: '3d' | '7d' | '30d',
    accountId?: string,
    includeInactive?: boolean
  ): Promise<PerformanceScore[]> {
    
    // Get all objects to score
    const objects = await this.getObjectsToScore(tenantId, objectType, accountId, includeInactive);
    
    // Calculate scores for all objects
    const scores: PerformanceScore[] = [];
    for (const obj of objects) {
      const score = await this.calculateScore(tenantId, obj.id, objectType, timeWindow);
      if (score) {
        // Add name and status to the score
        score.object_name = obj.name || obj.id;
        score.status = obj.status || 'UNKNOWN';
        // Add parent info for ad sets and ads
        if (objectType === 'adset' && obj.campaign_id) {
          (score as any).campaign_id = obj.campaign_id;
          (score as any).campaign_name = obj.campaign_name;
        } else if (objectType === 'ad' && obj.campaign_id) {
          (score as any).campaign_id = obj.campaign_id;
          (score as any).campaign_name = obj.campaign_name;
          (score as any).adset_id = obj.adset_id;
          (score as any).adset_name = obj.adset_name;
        }
        scores.push(score);
      }
    }
    
    // Sort by overall score (descending)
    scores.sort((a, b) => b.overall_score - a.overall_score);
    
    // Assign rankings
    scores.forEach((score, index) => {
      score.rank_overall = index + 1;
    });
    
    // Sort by efficiency and assign efficiency ranks
    const efficiencySorted = [...scores].sort((a, b) => b.efficiency_score - a.efficiency_score);
    efficiencySorted.forEach((score, index) => {
      const originalScore = scores.find(s => s.object_id === score.object_id);
      if (originalScore) {
        originalScore.rank_efficiency = index + 1;
      }
    });
    
    // Sort by performance and assign performance ranks
    const performanceSorted = [...scores].sort((a, b) => b.performance_score - a.performance_score);
    performanceSorted.forEach((score, index) => {
      const originalScore = scores.find(s => s.object_id === score.object_id);
      if (originalScore) {
        originalScore.rank_performance = index + 1;
      }
    });
    
    // Return sorted by overall score
    return scores;
  }
  
  /**
   * Get aggregated metrics for an object - queries fb_insights directly
   */
  private async getAggregatedMetrics(
    tenantId: string,
    objectId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    timeWindow: '3d' | '7d' | '30d'
  ) {
    // Convert time window to days
    const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;
    
    const result = await pool.query(`
      SELECT 
        COALESCE(SUM(spend), 0) as spend,
        COALESCE(SUM(impressions), 0) as impressions,
        COALESCE(SUM(reach), 0) as reach,
        COALESCE(SUM(clicks), 0) as clicks,
        COALESCE(SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::int)
            FROM jsonb_array_elements(i.actions) elem
            WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase', 'lead')
          ), 0)
        ), 0) as conversions,
        COALESCE(SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::numeric)
            FROM jsonb_array_elements(i.action_values) elem
            WHERE elem->>'action_type' IN ('omni_purchase', 'purchase')
          ), 0)
        ), 0) as conversion_value,
        CASE WHEN SUM(impressions) > 0 THEN (SUM(clicks)::float / SUM(impressions)) * 100 ELSE 0 END as ctr,
        CASE WHEN SUM(impressions) > 0 THEN SUM(spend) / SUM(impressions) * 1000 ELSE 0 END as cpm,
        CASE WHEN SUM(clicks) > 0 THEN SUM(spend) / SUM(clicks) ELSE 0 END as cpc,
        0 as cpa,
        0 as roas
      FROM marketing.fb_insights i
      WHERE tenant_id = $1
        AND object_id = $2
        AND object_type = $3
        AND date_start >= CURRENT_DATE - INTERVAL '1 day' * $4
    `, [tenantId, objectId, objectType, days]);
    
    if (result.rows.length === 0 || result.rows[0].impressions === 0) {
      return null;
    }
    
    const row = result.rows[0];
    // Calculate CPA and ROAS after getting conversions
    row.cpa = row.conversions > 0 ? row.spend / row.conversions : 0;
    row.roas = row.spend > 0 ? row.conversion_value / row.spend : 0;
    
    return row;
  }
  
  /**
   * Get Facebook quality rankings for an ad
   */
  private async getQualityRankings(tenantId: string, adId: string) {
    const result = await pool.query(`
      SELECT 
        quality_ranking, 
        engagement_rate_ranking, 
        conversion_rate_ranking
      FROM marketing.fb_metrics_agg
      WHERE tenant_id = $1
        AND entity_id = $2
        AND entity_type = 'ad'
      ORDER BY updated_at DESC
      LIMIT 1
    `, [tenantId, adId]);
    
    return result.rows.length > 0 ? result.rows[0] : null;
  }
  
  /**
   * Get account-level context for normalization - queries fb_insights directly
   */
  private async getAccountContext(
    tenantId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    timeWindow: '3d' | '7d' | '30d'
  ) {
    // Convert time window to days
    const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;
    
    // First aggregate metrics per object, then compute stats across objects
    const result = await pool.query(`
      WITH aggregated AS (
        SELECT 
          object_id,
          SUM(spend) as spend,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(
            COALESCE((
              SELECT SUM((elem->>'value')::int)
              FROM jsonb_array_elements(i.actions) elem
              WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase', 'lead')
            ), 0)
          ) as conversions,
          CASE WHEN SUM(impressions) > 0 THEN (SUM(clicks)::float / SUM(impressions)) * 100 ELSE 0 END as ctr,
          CASE WHEN SUM(impressions) > 0 THEN SUM(spend) / SUM(impressions) * 1000 ELSE 0 END as cpm,
          CASE WHEN SUM(clicks) > 0 THEN SUM(spend) / SUM(clicks) ELSE 0 END as cpc
        FROM marketing.fb_insights i
        WHERE tenant_id = $1
          AND object_type = $2
          AND date_start >= CURRENT_DATE - INTERVAL '1 day' * $3
        GROUP BY object_id
        HAVING SUM(impressions) > 0
      )
      SELECT 
        MIN(cpc) as min_cpc, MAX(cpc) as max_cpc, AVG(cpc) as avg_cpc,
        MIN(cpm) as min_cpm, MAX(cpm) as max_cpm, AVG(cpm) as avg_cpm,
        COALESCE(MIN(CASE WHEN conversions > 0 THEN spend / conversions END), 0) as min_cpa,
        COALESCE(MAX(CASE WHEN conversions > 0 THEN spend / conversions END), 0) as max_cpa,
        COALESCE(AVG(CASE WHEN conversions > 0 THEN spend / conversions END), 0) as avg_cpa,
        MIN(ctr) as min_ctr, MAX(ctr) as max_ctr, AVG(ctr) as avg_ctr,
        0 as min_roas, 0 as max_roas, 0 as avg_roas,
        MIN(impressions) as min_impressions, MAX(impressions) as max_impressions,
        MIN(spend) as min_spend, MAX(spend) as max_spend,
        MIN(conversions) as min_conversions, MAX(conversions) as max_conversions,
        MIN(CASE WHEN clicks > 0 THEN (conversions::float / clicks) * 100 ELSE 0 END) as min_conv_rate,
        MAX(CASE WHEN clicks > 0 THEN (conversions::float / clicks) * 100 ELSE 0 END) as max_conv_rate,
        AVG(CASE WHEN clicks > 0 THEN (conversions::float / clicks) * 100 ELSE 0 END) as avg_conv_rate
      FROM aggregated
    `, [tenantId, objectType, days]);
    
    return result.rows.length > 0 ? result.rows[0] : null;
  }
  
  /**
   * Get objects to score
   */
  private async getObjectsToScore(
    tenantId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    accountId?: string,
    includeInactive?: boolean
  ) {
    if (objectType === 'campaign') {
      const accountFilter = accountId ? 'AND fb_account_id = $2' : '';
      const statusFilter = includeInactive ? '' : "AND status = 'ACTIVE'";
      const params = accountId ? [tenantId, accountId] : [tenantId];
      
      const result = await pool.query(`
        SELECT DISTINCT 
          campaign_id as id,
          campaign_name as name,
          status
        FROM marketing.fb_campaigns
        WHERE tenant_id = $1 ${accountFilter} ${statusFilter}
      `, params);
      
      return result.rows;
    } else if (objectType === 'adset') {
      const statusFilter = includeInactive ? '' : "AND a.status = 'ACTIVE'";
      
      const result = await pool.query(`
        SELECT DISTINCT 
          a.adset_id as id,
          a.adset_name as name,
          a.status,
          c.campaign_id as campaign_id,
          c.campaign_name as campaign_name
        FROM marketing.fb_ad_sets a
        JOIN marketing.fb_campaigns c ON a.fb_campaign_id = c.id
        WHERE a.tenant_id = $1 ${statusFilter}
      `, [tenantId]);
      
      return result.rows;
    } else {
      const statusFilter = includeInactive ? '' : "AND ad.status = 'ACTIVE'";
      
      const result = await pool.query(`
        SELECT DISTINCT 
          ad.ad_id as id,
          ad.ad_name as name,
          ad.status,
          c.campaign_id as campaign_id,
          c.campaign_name as campaign_name,
          a.adset_id as adset_id,
          a.adset_name as adset_name
        FROM marketing.fb_ads ad
        JOIN marketing.fb_ad_sets a ON ad.fb_adset_id = a.id
        JOIN marketing.fb_campaigns c ON a.fb_campaign_id = c.id
        WHERE ad.tenant_id = $1 ${statusFilter}
      `, [tenantId]);
      
      return result.rows;
    }
  }
  
  /**
   * Calculate Efficiency Score (inverse of costs - lower is better)
   * Score: 0-100, where 100 = best (lowest costs)
   */
  private calculateEfficiencyScore(metrics: any, context: any): number {
    if (!metrics || !context) return 50; // Default to average
    
    const cpcScore = this.inverseNormalize(metrics.cpc, context.min_cpc, context.max_cpc);
    const cpmScore = this.inverseNormalize(metrics.cpm, context.min_cpm, context.max_cpm);
    const cpaScore = metrics.cpa > 0 && context.max_cpa > 0
      ? this.inverseNormalize(metrics.cpa, context.min_cpa, context.max_cpa)
      : 50;
    
    return (cpcScore + cpmScore + cpaScore) / 3;
  }
  
  /**
   * Calculate Performance Score (higher is better)
   * Score: 0-100, where 100 = best (highest performance)
   */
  private calculatePerformanceScore(metrics: any, context: any): number {
    if (!metrics || !context) return 50;
    
    const ctrScore = this.normalize(metrics.ctr, context.min_ctr, context.max_ctr);
    const convRateScore = this.normalize(metrics.conversion_rate, context.min_conv_rate, context.max_conv_rate);
    const roasScore = metrics.roas > 0 && context.max_roas > 0
      ? this.normalize(metrics.roas, context.min_roas, context.max_roas)
      : 50;
    
    return (ctrScore + convRateScore + roasScore) / 3;
  }
  
  /**
   * Calculate Quality Score from Facebook rankings
   */
  private calculateQualityScore(rankings: any): number {
    if (!rankings) return 50; // Default to average
    
    const rankingToScore = (ranking: string | null) => {
      if (!ranking) return 50;
      if (ranking.includes('ABOVE_AVERAGE')) return 100;
      if (ranking.includes('AVERAGE')) return 75;
      if (ranking.includes('BELOW_AVERAGE')) return 25;
      return 50;
    };
    
    const qualityScore = rankingToScore(rankings.quality_ranking);
    const engagementScore = rankingToScore(rankings.engagement_rate_ranking);
    const conversionScore = rankingToScore(rankings.conversion_rate_ranking);
    
    return (qualityScore + engagementScore + conversionScore) / 3;
  }
  
  /**
   * Calculate Volume Score (scale/reach)
   */
  private calculateVolumeScore(metrics: any, context: any): number {
    if (!metrics || !context) return 50;
    
    const impressionsScore = this.normalize(metrics.impressions, context.min_impressions, context.max_impressions);
    const spendScore = this.normalize(metrics.spend, context.min_spend, context.max_spend);
    const conversionsScore = metrics.conversions > 0
      ? this.normalize(metrics.conversions, context.min_conversions, context.max_conversions)
      : 0;
    
    return (impressionsScore + spendScore + conversionsScore) / 3;
  }
  
  /**
   * Normalize value to 0-100 scale (higher is better)
   */
  private normalize(value: number, min: number, max: number): number {
    if (max === min) return 50;
    if (value <= min) return 0;
    if (value >= max) return 100;
    return ((value - min) / (max - min)) * 100;
  }
  
  /**
   * Inverse normalize (lower is better, like costs)
   */
  private inverseNormalize(value: number, min: number, max: number): number {
    if (max === min) return 50;
    if (value <= min) return 100;
    if (value >= max) return 0;
    return 100 - ((value - min) / (max - min)) * 100;
  }
  
  /**
   * Get performance tier from overall score
   */
  private getPerformanceTier(score: number): PerformanceTier {
    if (score >= 85) return 'top_performer';
    if (score >= 70) return 'high_performer';
    if (score >= 50) return 'average';
    if (score >= 30) return 'below_average';
    return 'poor';
  }
  
  /**
   * Identify strengths and weaknesses
   */
  private identifyStrengthsWeaknesses(componentScores: {
    efficiency_score: number;
    performance_score: number;
    quality_score: number;
    volume_score: number;
  }) {
    const scores = [
      { name: 'Efficiency', score: componentScores.efficiency_score },
      { name: 'Performance', score: componentScores.performance_score },
      { name: 'Quality', score: componentScores.quality_score },
      { name: 'Volume', score: componentScores.volume_score },
    ];
    
    scores.sort((a, b) => b.score - a.score);
    
    return {
      topStrength: scores[0].score > 70 ? scores[0].name : null,
      topWeakness: scores[3].score < 50 ? scores[3].name : null,
    };
  }
  
  /**
   * Generate actionable recommendations
   */
  private generateRecommendations(
    metrics: any,
    qualityRankings: any,
    componentScores: any
  ): string[] {
    const recommendations: string[] = [];
    
    // Efficiency recommendations
    if (componentScores.efficiency_score < 50) {
      if (metrics.cpc > metrics.cpa * 0.3) {
        recommendations.push('High CPC detected. Consider refining targeting or adjusting bids.');
      }
      if (metrics.cpm > 20) {
        recommendations.push('High CPM. Try expanding audience or testing different placements.');
      }
    }
    
    // Performance recommendations
    if (componentScores.performance_score < 50) {
      if (metrics.ctr < 1.0) {
        recommendations.push('Low CTR. Improve ad creative, headlines, or targeting.');
      }
      if (metrics.conversion_rate < 2.0) {
        recommendations.push('Low conversion rate. Optimize landing page or refine audience.');
      }
      if (metrics.roas < 2.0 && metrics.roas > 0) {
        recommendations.push('Low ROAS. Review pricing, offers, or conversion funnel.');
      }
    }
    
    // Quality recommendations
    if (qualityRankings) {
      if (qualityRankings.quality_ranking?.includes('BELOW_AVERAGE')) {
        recommendations.push('Below average quality ranking. Refresh creative and test new messaging.');
      }
      if (qualityRankings.engagement_rate_ranking?.includes('BELOW_AVERAGE')) {
        recommendations.push('Low engagement. Make content more compelling or test different formats.');
      }
    }
    
    // Volume recommendations
    if (componentScores.volume_score < 30) {
      recommendations.push('Low volume. Consider increasing budget or expanding reach.');
    }
    
    return recommendations;
  }
}

export const facebookScoringService = new FacebookScoringService();
