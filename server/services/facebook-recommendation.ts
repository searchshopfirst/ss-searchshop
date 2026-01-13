import { pool } from '../db';
import { facebookScoringService, PerformanceScore } from './facebook-scoring';

export type RecommendationType = 
  | 'budget_shift'
  | 'pause_campaign'
  | 'activate_campaign'
  | 'performance_alert'
  | 'creative_optimization'
  | 'audience_expansion'
  | 'audience_pause'
  | 'temporal_optimization'
  | 'geographic_optimization'
  | 'bid_adjustment'
  | 'ad_pause'
  | 'ad_refresh'
  | 'strategic_insight';

export type RecommendationPriority = 'critical' | 'high' | 'medium' | 'low';
export type RecommendationImpact = 'high' | 'medium' | 'low';

export type TrendDirection = 'improving' | 'declining' | 'stable' | 'unknown';

export interface RecentTrend {
  direction: TrendDirection;
  change_percent: number;
  recent_score?: number;
  previous_score?: number;
  description: string;
}

export interface Recommendation {
  id: string;
  type: RecommendationType;
  priority: RecommendationPriority;
  impact: RecommendationImpact;
  title: string;
  description: string;
  reasoning: string;
  estimated_impact: string;
  
  // Related objects
  object_type: 'campaign' | 'adset' | 'ad' | 'account';
  object_id?: string;
  object_name?: string;
  
  // Parent references for filtering
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  
  // Actionable data
  action_label?: string;
  action_data?: any;
  
  // Supporting metrics
  current_value?: number;
  target_value?: number;
  potential_savings?: number;
  potential_gain?: number;
  
  // Performance score details (for modal)
  score_details?: {
    overall_score: number;
    efficiency_score?: number;
    performance_score?: number;
    quality_score?: number;
    volume_score?: number;
    performance_tier?: string;
  };
  
  // Recent trend data
  recent_trend?: RecentTrend;
  
  created_at: Date;
}

export interface RecommendationSummary {
  total_recommendations: number;
  by_priority: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  by_type: {
    [key in RecommendationType]?: number;
  };
  total_potential_savings: number;
  total_potential_gain: number;
}

/**
 * Recommendation Engine Service
 * Analyzes performance data and generates actionable recommendations
 */
export class RecommendationService {
  
  /**
   * Calculate recent trend for an object by comparing 3-day vs full window performance
   */
  private async calculateTrend(
    tenantId: string,
    objectId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    fullWindowScore: number | undefined,
    timeWindow: '3d' | '7d' | '30d'
  ): Promise<RecentTrend> {
    try {
      // If already looking at 3d window, we need to compare against 7d or check day-over-day
      if (timeWindow === '3d') {
        // For 3d window, compare against 7d if available
        const sevenDayResult = await pool.query(`
          SELECT overall_score
          FROM marketing.fb_performance_scores
          WHERE tenant_id = $1 AND object_id = $2 AND object_type = $3 AND time_window = '7d'
        `, [tenantId, objectId, objectType]);
        
        if (sevenDayResult.rows.length > 0 && fullWindowScore !== undefined) {
          const previousScore = parseFloat(sevenDayResult.rows[0].overall_score);
          const changePercent = previousScore > 0 ? ((fullWindowScore - previousScore) / previousScore) * 100 : 0;
          
          let direction: TrendDirection = 'stable';
          let description = 'Performance is stable';
          
          if (changePercent > 10) {
            direction = 'improving';
            description = `Improving +${changePercent.toFixed(0)}% vs last 7 days`;
          } else if (changePercent < -10) {
            direction = 'declining';
            description = `Declining ${changePercent.toFixed(0)}% vs last 7 days`;
          } else {
            description = `Stable (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(0)}% vs last 7 days)`;
          }
          
          return {
            direction,
            change_percent: changePercent,
            recent_score: fullWindowScore,
            previous_score: previousScore,
            description,
          };
        }
      } else {
        // For 7d/30d windows, compare recent 3d against the full window
        const threeDayResult = await pool.query(`
          SELECT overall_score
          FROM marketing.fb_performance_scores
          WHERE tenant_id = $1 AND object_id = $2 AND object_type = $3 AND time_window = '3d'
        `, [tenantId, objectId, objectType]);
        
        if (threeDayResult.rows.length > 0 && fullWindowScore !== undefined) {
          const recentScore = parseFloat(threeDayResult.rows[0].overall_score);
          const changePercent = fullWindowScore > 0 ? ((recentScore - fullWindowScore) / fullWindowScore) * 100 : 0;
          
          let direction: TrendDirection = 'stable';
          let description = 'Recent performance is stable';
          
          if (changePercent > 10) {
            direction = 'improving';
            description = `Recent 3 days improving +${changePercent.toFixed(0)}% vs ${timeWindow} avg`;
          } else if (changePercent < -10) {
            direction = 'declining';
            description = `Recent 3 days declining ${changePercent.toFixed(0)}% vs ${timeWindow} avg`;
          } else {
            description = `Recent 3 days stable (${changePercent > 0 ? '+' : ''}${changePercent.toFixed(0)}% vs ${timeWindow} avg)`;
          }
          
          return {
            direction,
            change_percent: changePercent,
            recent_score: recentScore,
            previous_score: fullWindowScore,
            description,
          };
        }
      }
      
      return {
        direction: 'unknown',
        change_percent: 0,
        description: 'Trend data not available',
      };
    } catch (error) {
      console.error(`Error calculating trend for ${objectType} ${objectId}:`, error);
      return {
        direction: 'unknown',
        change_percent: 0,
        description: 'Trend data not available',
      };
    }
  }

  /**
   * Generate all recommendations for a tenant
   */
  async generateRecommendations(
    tenantId: string,
    accountId?: string,
    timeWindow: '3d' | '7d' | '30d' = '30d'
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Get all performance scores
    const [campaignScores, adsetScores, adScores] = await Promise.all([
      facebookScoringService.getRankedObjects(tenantId, 'campaign', timeWindow, accountId, false),
      facebookScoringService.getRankedObjects(tenantId, 'adset', timeWindow, accountId, false),
      facebookScoringService.getRankedObjects(tenantId, 'ad', timeWindow, accountId, false),
    ]);
    
    console.log(`[Recommendations] Got ${campaignScores.length} campaigns, ${adsetScores.length} ad sets, ${adScores.length} ads`);
    
    // Generate different types of recommendations
    const [
      budgetRecs,
      pauseRecs,
      activateRecs,
      alertRecs,
      creativeRecs,
      bidRecs,
      audienceRecs,
      temporalRecs,
      geoRecs,
      adPauseRecs,
      adRefreshRecs,
    ] = await Promise.all([
      this.generateBudgetRecommendations(tenantId, campaignScores, timeWindow),
      this.generatePauseRecommendations(tenantId, campaignScores, timeWindow),
      this.generateActivateCampaignRecommendations(tenantId, accountId, timeWindow),
      this.generatePerformanceAlerts(tenantId, campaignScores, timeWindow),
      this.generateCreativeRecommendations(tenantId, adScores, timeWindow),
      this.generateBidRecommendations(tenantId, adsetScores, timeWindow),
      this.generateAudienceRecommendations(tenantId, adsetScores, timeWindow),
      this.generateTemporalRecommendations(tenantId, adsetScores, timeWindow),
      this.generateGeographicRecommendations(tenantId, adsetScores, timeWindow),
      this.generateAdPauseRecommendations(tenantId, adScores, timeWindow),
      this.generateAdRefreshRecommendations(tenantId, adScores, timeWindow),
    ]);
    
    recommendations.push(
      ...budgetRecs,
      ...pauseRecs,
      ...activateRecs,
      ...alertRecs,
      ...creativeRecs,
      ...bidRecs,
      ...audienceRecs,
      ...temporalRecs,
      ...geoRecs,
      ...adPauseRecs,
      ...adRefreshRecs
    );
    
    // Add trend data to each recommendation
    const effectiveTimeWindow = timeWindow as '3d' | '7d' | '30d';
    const recsWithTrends = await Promise.all(
      recommendations.map(async (rec) => {
        if (rec.object_id && rec.object_type !== 'account') {
          const trend = await this.calculateTrend(
            tenantId,
            rec.object_id,
            rec.object_type as 'campaign' | 'adset' | 'ad',
            rec.score_details?.overall_score,
            effectiveTimeWindow
          );
          return { ...rec, recent_trend: trend };
        }
        return rec;
      })
    );
    
    // Sort by priority (critical > high > medium > low)
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    recsWithTrends.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    
    return recsWithTrends;
  }
  
  /**
   * Generate budget shift recommendations
   */
  private async generateBudgetRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    if (scores.length < 2) return recommendations;
    
    // Find top performers and poor performers
    const topPerformers = scores.filter(s => s.performance_tier === 'top_performer' || s.performance_tier === 'high_performer');
    const poorPerformers = scores.filter(s => s.performance_tier === 'poor' || s.performance_tier === 'below_average');
    
    if (topPerformers.length > 0 && poorPerformers.length > 0) {
      const topCampaign = topPerformers[0];
      const poorCampaign = poorPerformers[0];
      
      // Get spend data
      const spendData = await this.getSpendData(tenantId, [topCampaign.object_id, poorCampaign.object_id], timeWindow);
      const poorSpend = spendData[poorCampaign.object_id] || 0;
      const topSpend = spendData[topCampaign.object_id] || 0;
      
      // Score-based budget recommendation (works even without ROAS)
      const scoreDiff = topCampaign.overall_score - poorCampaign.overall_score;
      
      if (poorSpend > 30 && scoreDiff > 15) {
        const suggestedShift = Math.min(poorSpend * 0.3, 1000); // Shift 30% or max $1000
        
        // Estimate impact based on score difference
        const topROAS = topCampaign.roas || 0;
        const poorROAS = poorCampaign.roas || 0;
        const estimatedGain = topROAS > 0 && poorROAS >= 0 
          ? suggestedShift * (topROAS - poorROAS)
          : suggestedShift * 0.2; // Assume 20% improvement if no ROAS data
        
        recommendations.push({
          id: `budget_${topCampaign.object_id}_${poorCampaign.object_id}`,
          type: 'budget_shift',
          priority: scoreDiff > 50 ? 'high' : 'medium',
          impact: scoreDiff > 50 ? 'high' : 'medium',
          title: 'Reallocate Budget to Higher Performer',
          description: `Shift $${suggestedShift.toFixed(2)} from "${poorCampaign.object_name}" (score: ${poorCampaign.overall_score}) to "${topCampaign.object_name}" (score: ${topCampaign.overall_score})`,
          reasoning: `${topCampaign.object_name} significantly outperforms ${poorCampaign.object_name} with a ${scoreDiff}-point higher score. Reallocating budget could improve overall returns.`,
          estimated_impact: estimatedGain > 0 ? `Estimated +$${estimatedGain.toFixed(2)} in returns` : 'Better overall performance',
          object_type: 'campaign',
          object_id: topCampaign.object_id,
          object_name: topCampaign.object_name,
          action_label: `Shift $${suggestedShift.toFixed(0)} from low performer to this high-performing campaign`,
          action_data: {
            from_campaign_id: poorCampaign.object_id,
            to_campaign_id: topCampaign.object_id,
            suggested_amount: suggestedShift,
          },
          current_value: poorSpend,
          target_value: poorSpend - suggestedShift,
          potential_gain: estimatedGain > 0 ? estimatedGain : undefined,
          created_at: new Date(),
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * Generate pause campaign recommendations
   */
  private async generatePauseRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Find campaigns with poor performance
    const poorPerformers = scores.filter(s => (s.performance_tier === 'poor' || s.performance_tier === 'below_average') && s.overall_score < 40);
    
    for (const campaign of poorPerformers) {
      const spendData = await this.getSpendData(tenantId, [campaign.object_id], timeWindow);
      const spend = spendData[campaign.object_id] || 0;
      
      // IMPORTANT: Skip campaigns with strong absolute performance metrics
      // Even if relative score is low, these are genuinely good performers
      const conversions = campaign.conversions || 0;
      const cpa = Number(campaign.cpa) || 0;
      const ctr = Number(campaign.ctr) || 0;
      
      const hasHighConversions = conversions >= 30; // Significant conversion volume for campaigns
      const hasLowCPA = cpa > 0 && cpa < 15; // Efficient cost per acquisition
      const hasHighCTR = ctr > 5; // Well above typical 1-2% CTR
      
      // If the campaign meets 2+ of these criteria, it's performing well - don't flag it
      const strongMetrics = [hasHighConversions, hasLowCPA, hasHighCTR].filter(Boolean).length;
      if (strongMetrics >= 2) {
        console.log(`Skipping campaign "${campaign.object_name}" from pause recommendation - strong absolute metrics: ${conversions} conversions, $${cpa.toFixed(2)} CPA, ${ctr.toFixed(2)}% CTR`);
        continue;
      }
      
      if (spend > 30) { // Only recommend pausing if meaningful spend
        // Build detailed reasoning
        const performanceIssues = [];
        if (campaign.cpc && campaign.cpc > 1) performanceIssues.push(`high cost-per-click ($${Number(campaign.cpc).toFixed(2)})`);
        if (campaign.ctr && campaign.ctr < 2) performanceIssues.push(`low click-through rate (${Number(campaign.ctr).toFixed(2)}%)`);
        if (campaign.cpa && campaign.cpa > 5) performanceIssues.push(`high cost-per-acquisition ($${Number(campaign.cpa).toFixed(2)})`);
        
        const issuesText = performanceIssues.length > 0 
          ? ` Key issues: ${performanceIssues.join(', ')}.`
          : '';

        const detailedReasoning = `This campaign has spent $${spend.toFixed(2)} in the last ${timeWindow.replace('d', ' days')} but has a ${campaign.performance_tier.replace('_', ' ')} performance score of ${campaign.overall_score}/100, placing it in the bottom tier of your campaigns.${issuesText} ${campaign.top_weakness || 'Multiple performance metrics are significantly below account average.'}

**Why pause?** Pausing this campaign would prevent further spend on underperforming ads and allow you to reallocate budget to better-performing campaigns, improving your overall account efficiency.`;
        
        recommendations.push({
          id: `pause_${campaign.object_id}`,
          type: 'pause_campaign',
          priority: spend > 500 ? 'critical' : 'high',
          impact: spend > 500 ? 'high' : 'medium',
          title: 'Consider Pausing Low Performer',
          description: `"${campaign.object_name}" is underperforming with a score of ${campaign.overall_score}/100`,
          reasoning: detailedReasoning,
          estimated_impact: `Save ~$${(spend * 0.5).toFixed(2)} by preventing continued spend on underperforming ads`,
          object_type: 'campaign',
          object_id: campaign.object_id,
          object_name: campaign.object_name,
          action_label: 'Pause this campaign to stop wasting budget on underperforming ads',
          action_data: {
            campaign_id: campaign.object_id,
          },
          current_value: campaign.overall_score,
          potential_savings: spend * 0.5,
          score_details: {
            overall_score: campaign.overall_score,
            efficiency_score: campaign.efficiency_score,
            performance_score: campaign.performance_score,
            quality_score: campaign.quality_score,
            volume_score: campaign.volume_score,
            performance_tier: campaign.performance_tier,
          },
          created_at: new Date(),
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * Generate performance alert recommendations
   */
  private async generatePerformanceAlerts(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    for (const campaign of scores) {
      const cpc = Number(campaign.cpc) || 0;
      const ctr = Number(campaign.ctr) || 0;
      
      // High CPC alert
      const avgCPC = await this.getAccountAverageCPC(tenantId, timeWindow);
      if (cpc > avgCPC * 1.3 && cpc > 0.5) {
        recommendations.push({
          id: `alert_cpc_${campaign.object_id}`,
          type: 'performance_alert',
          priority: 'medium',
          impact: 'medium',
          title: 'High Cost Per Click Detected',
          description: `"${campaign.object_name}" has CPC 30% above account average`,
          reasoning: `Current CPC is $${cpc.toFixed(2)} vs account average of $${avgCPC.toFixed(2)}`,
          estimated_impact: 'Review targeting and bidding strategy',
          object_type: 'campaign',
          object_id: campaign.object_id,
          object_name: campaign.object_name,
          action_label: 'Review targeting and bidding strategy to reduce cost per click',
          current_value: cpc,
          target_value: avgCPC,
          created_at: new Date(),
        });
      }
      
      // Low CTR alert
      const avgCTR = await this.getAccountAverageCTR(tenantId, timeWindow);
      if (ctr < avgCTR * 0.7 && ctr < 5) {
        recommendations.push({
          id: `alert_ctr_${campaign.object_id}`,
          type: 'performance_alert',
          priority: 'medium',
          impact: 'medium',
          title: 'Low Click-Through Rate',
          description: `"${campaign.object_name}" has CTR 30% below account average`,
          reasoning: `Current CTR is ${ctr.toFixed(2)}% vs account average of ${avgCTR.toFixed(2)}%`,
          estimated_impact: 'Consider refreshing ad creative or messaging',
          object_type: 'campaign',
          object_id: campaign.object_id,
          object_name: campaign.object_name,
          action_label: 'Refresh ad creative or messaging to improve click-through rate',
          current_value: ctr,
          target_value: avgCTR,
          created_at: new Date(),
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * Generate creative optimization recommendations
   */
  private async generateCreativeRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    if (scores.length < 5) return recommendations;
    
    // Analyze creative performance patterns
    const topAds = scores.filter(s => s.performance_tier === 'top_performer' || s.performance_tier === 'high_performer');
    
    if (topAds.length >= 3) {
      const avgTopCTR = topAds.reduce((sum, ad) => sum + (ad.ctr || 0), 0) / topAds.length;
      const avgAllCTR = scores.reduce((sum, ad) => sum + (ad.ctr || 0), 0) / scores.length;
      
      if (avgTopCTR > avgAllCTR * 1.3) {
        recommendations.push({
          id: `creative_pattern`,
          type: 'creative_optimization',
          priority: 'medium',
          impact: 'high',
          title: 'Replicate Top Performing Creative Elements',
          description: 'Top performing ads have 30% higher CTR on average',
          reasoning: `Your top ${topAds.length} ads achieve ${avgTopCTR.toFixed(2)}% CTR vs ${avgAllCTR.toFixed(2)}% average. Analyze their common elements.`,
          estimated_impact: 'Potential 30% CTR improvement across campaigns',
          object_type: 'account',
          action_label: 'Analyze top performing ads and replicate their creative elements',
          current_value: avgAllCTR,
          target_value: avgTopCTR,
          created_at: new Date(),
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * Generate bid adjustment recommendations
   */
  private async generateBidRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    const avgCPA = await this.getAccountAverageCPA(tenantId, timeWindow);
    const highCPAAdsets = scores.filter(s => (s.cpa || 0) > avgCPA * 1.5 && (s.cpa || 0) > 5);
    
    for (const adset of highCPAAdsets.slice(0, 3)) { // Top 3
      const cpa = Number(adset.cpa) || 0;
      recommendations.push({
        id: `bid_${adset.object_id}`,
        type: 'bid_adjustment',
        priority: 'low',
        impact: 'medium',
        title: 'Consider Lowering Bid',
        description: `"${adset.object_name}" has CPA 50% above account average`,
        reasoning: `Current CPA is $${cpa.toFixed(2)} vs account average of $${avgCPA.toFixed(2)}`,
        estimated_impact: `Potential savings of 20-30%`,
        object_type: 'adset',
        object_id: adset.object_id,
        object_name: adset.object_name,
        action_label: 'Adjust Bid',
        current_value: cpa,
        target_value: avgCPA,
        created_at: new Date(),
      });
    }
    
    return recommendations;
  }
  
  /**
   * Generate activate campaign recommendations
   */
  private async generateActivateCampaignRecommendations(
    tenantId: string,
    accountId: string | undefined,
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Find paused campaigns
    const result = await pool.query(`
      SELECT DISTINCT c.campaign_id, c.campaign_name, c.objective, c.status
      FROM marketing.fb_campaigns c
      WHERE c.tenant_id = $1
        AND c.status = 'PAUSED'
        ${accountId ? 'AND c.account_id = $2' : ''}
      LIMIT 5
    `, accountId ? [tenantId, accountId] : [tenantId]);
    
    if (result.rows.length === 0) return recommendations;
    
    // Check if there are currently active high-performing campaigns
    const activePerformers = await pool.query(`
      SELECT COUNT(*) as count
      FROM marketing.fb_aggregated_metrics m
      JOIN marketing.fb_campaigns c ON m.object_id = c.campaign_id
      WHERE m.tenant_id = $1
        AND m.object_type = 'campaign'
        AND m.time_window = $2
        AND c.status = 'ACTIVE'
        AND m.roas > 2.0
    `, [tenantId, timeWindow]);
    
    const hasGoodActiveCampaigns = parseInt(activePerformers.rows[0]?.count || '0') > 0;
    
    for (const campaign of result.rows.slice(0, 2)) {
      // Check historical performance
      const metrics = await pool.query(`
        SELECT AVG(roas) as avg_roas, AVG(ctr) as avg_ctr, SUM(spend) as total_spend
        FROM marketing.fb_aggregated_metrics
        WHERE tenant_id = $1
          AND object_id = $2
          AND object_type = 'campaign'
      `, [tenantId, campaign.campaign_id]);
      
      const avgROAS = parseFloat(metrics.rows[0]?.avg_roas || '0');
      const avgCTR = parseFloat(metrics.rows[0]?.avg_ctr || '0');
      const totalSpend = parseFloat(metrics.rows[0]?.total_spend || '0');
      
      // Only recommend if campaign has historical data and wasn't terrible
      if (totalSpend > 50 && (avgROAS > 1.5 || avgCTR > 2.0)) {
        recommendations.push({
          id: `activate_${campaign.campaign_id}`,
          type: 'activate_campaign',
          priority: hasGoodActiveCampaigns ? 'low' : 'medium',
          impact: 'medium',
          title: 'Consider Re-activating Campaign',
          description: `"${campaign.campaign_name}" showed promising historical performance`,
          reasoning: `Historical metrics: ${avgROAS.toFixed(2)}x ROAS, ${avgCTR.toFixed(2)}% CTR with $${totalSpend.toFixed(0)} total spend`,
          estimated_impact: 'Could generate additional conversions based on past performance',
          object_type: 'campaign',
          object_id: campaign.campaign_id,
          object_name: campaign.campaign_name,
          action_label: 'Re-activate this campaign to test if it can replicate past success',
          current_value: 0,
          target_value: avgROAS,
          created_at: new Date(),
        });
      }
    }
    
    return recommendations;
  }
  
  /**
   * Generate audience recommendations (pause/expand)
   */
  private async generateAudienceRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    if (scores.length < 3) return recommendations;
    
    // Analyze ad sets by their targeting
    const poorPerformers = scores.filter(s => 
      (s.performance_tier === 'poor' || s.performance_tier === 'below_average')
    );
    
    const topPerformers = scores.filter(s => 
      (s.performance_tier === 'top_performer' || s.performance_tier === 'high_performer')
    );
    
    // Recommend pausing poor-performing ad sets with specific audiences
    for (const adset of poorPerformers.slice(0, 3)) {
      // Get actual spend data, metrics, and campaign info
      const metricsResult = await pool.query(`
        SELECT m.spend, m.conversions, m.ctr, m.cpa, ads.campaign_id, c.campaign_name
        FROM marketing.fb_aggregated_metrics m
        LEFT JOIN marketing.fb_ad_sets ads ON ads.adset_id = m.object_id AND ads.tenant_id = m.tenant_id
        LEFT JOIN marketing.fb_campaigns c ON c.campaign_id = ads.campaign_id AND c.tenant_id = m.tenant_id
        WHERE m.tenant_id = $1 AND m.object_id = $2 AND m.object_type = 'adset' AND m.time_window = $3
      `, [tenantId, adset.object_id, timeWindow]);
      
      const row = metricsResult.rows[0];
      const spend = parseFloat(row?.spend || '0');
      const conversions = parseFloat(row?.conversions || '0');
      const ctr = parseFloat(row?.ctr || '0');
      const cpa = parseFloat(row?.cpa || '0');
      
      if (spend < 100) continue; // Skip low-spend ad sets
      
      // IMPORTANT: Skip ad sets with strong absolute performance metrics
      // Even if relative score is low, these are genuinely good performers
      const hasHighConversions = conversions >= 15; // Significant conversion volume
      const hasLowCPA = cpa > 0 && cpa < 15; // Efficient cost per acquisition
      const hasHighCTR = ctr > 5; // Well above typical 1-2% CTR
      
      // If the ad set meets 2+ of these criteria, it's performing well - don't flag it
      const strongMetrics = [hasHighConversions, hasLowCPA, hasHighCTR].filter(Boolean).length;
      if (strongMetrics >= 2) {
        console.log(`Skipping ad set "${adset.object_name}" from pause recommendation - strong absolute metrics: ${conversions} conversions, $${cpa.toFixed(2)} CPA, ${ctr.toFixed(2)}% CTR`);
        continue;
      }
      
      const adsetDetails = await pool.query(`
        SELECT targeting
        FROM marketing.fb_ad_sets
        WHERE adset_id = $1 AND tenant_id = $2
      `, [adset.object_id, tenantId]);
      
      if (adsetDetails.rows.length > 0 && adsetDetails.rows[0].targeting) {
        const targeting = adsetDetails.rows[0].targeting;
        let audienceDesc = 'broad audience';
        
        if (targeting.custom_audiences && targeting.custom_audiences.length > 0) {
          audienceDesc = 'custom audiences';
        } else if (targeting.interests && targeting.interests.length > 0) {
          audienceDesc = `interests: ${targeting.interests.slice(0, 2).map((i: any) => i.name || i).join(', ')}`;
        } else if (targeting.behaviors && targeting.behaviors.length > 0) {
          audienceDesc = `behaviors: ${targeting.behaviors.slice(0, 2).map((b: any) => b.name || b).join(', ')}`;
        }
        
        const roas = parseFloat(adset.roas as any) || 0;
        recommendations.push({
          id: `audience_pause_${adset.object_id}`,
          type: 'audience_pause',
          priority: 'medium',
          impact: 'medium',
          title: 'Pause Underperforming Audience',
          description: `"${adset.object_name}" targeting ${audienceDesc} is underperforming`,
          reasoning: `Performance score: ${adset.overall_score}/100, ROAS: ${roas.toFixed(2)}x with $${spend.toFixed(0)} spend`,
          estimated_impact: `Save ~$${(spend * 0.3).toFixed(0)} by pausing this audience`,
          object_type: 'adset',
          object_id: adset.object_id,
          object_name: adset.object_name,
          campaign_id: row?.campaign_id,
          campaign_name: row?.campaign_name,
          action_label: `Pause this ad set to stop spending on the underperforming ${audienceDesc}`,
          potential_savings: spend * 0.3,
          score_details: {
            overall_score: adset.overall_score,
            efficiency_score: adset.efficiency_score,
            performance_score: adset.performance_score,
            quality_score: adset.quality_score,
            volume_score: adset.volume_score,
            performance_tier: adset.performance_tier,
          },
          created_at: new Date(),
        });
      }
    }
    
    // Recommend expanding successful audiences
    for (const adset of topPerformers.slice(0, 2)) {
      // Get actual conversions data and campaign info
      const metricsResult = await pool.query(`
        SELECT m.conversions, m.spend, ads.campaign_id, c.campaign_name
        FROM marketing.fb_aggregated_metrics m
        LEFT JOIN marketing.fb_ad_sets ads ON ads.adset_id = m.object_id AND ads.tenant_id = m.tenant_id
        LEFT JOIN marketing.fb_campaigns c ON c.campaign_id = ads.campaign_id AND c.tenant_id = m.tenant_id
        WHERE m.tenant_id = $1 AND m.object_id = $2 AND m.object_type = 'adset' AND m.time_window = $3
      `, [tenantId, adset.object_id, timeWindow]);
      
      const row = metricsResult.rows[0];
      const conversions = parseFloat(row?.conversions || '0');
      const spend = parseFloat(row?.spend || '0');
      if (spend < 100) continue; // Skip low-spend ad sets
      
      const adsetDetails = await pool.query(`
        SELECT targeting
        FROM marketing.fb_ad_sets
        WHERE adset_id = $1 AND tenant_id = $2
      `, [adset.object_id, tenantId]);
      
      if (adsetDetails.rows.length > 0 && adsetDetails.rows[0].targeting) {
        const targeting = adsetDetails.rows[0].targeting;
        const hasNarrowTargeting = 
          (targeting.interests && targeting.interests.length > 2) ||
          (targeting.custom_audiences && targeting.custom_audiences.length > 0) ||
          (targeting.age_min && targeting.age_max && (targeting.age_max - targeting.age_min) < 20);
        
        if (hasNarrowTargeting && (adset.roas || 0) > 2.0) {
          recommendations.push({
            id: `audience_expand_${adset.object_id}`,
            type: 'audience_expansion',
            priority: 'low',
            impact: 'high',
            title: 'Expand High-Performing Audience',
            description: `"${adset.object_name}" is performing well with narrow targeting`,
            reasoning: `Performance score: ${adset.overall_score}/100, ROAS: ${(adset.roas || 0).toFixed(2)}x - consider expanding to similar audiences`,
            estimated_impact: `Potential to scale results by 2-3x with broader targeting`,
            object_type: 'adset',
            object_id: adset.object_id,
            object_name: adset.object_name,
            campaign_id: row?.campaign_id,
            campaign_name: row?.campaign_name,
            action_label: 'Create a lookalike or expand age ranges to scale this successful audience',
            potential_gain: conversions * 2,
            score_details: {
              overall_score: adset.overall_score,
              efficiency_score: adset.efficiency_score,
              performance_score: adset.performance_score,
              quality_score: adset.quality_score,
              volume_score: adset.volume_score,
              performance_tier: adset.performance_tier,
            },
            created_at: new Date(),
          });
        }
      }
    }
    
    return recommendations;
  }
  
  /**
   * Generate temporal optimization recommendations
   */
  private async generateTemporalRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Check if we have hourly insights data
    const hourlyData = await pool.query(`
      SELECT 
        i.object_id,
        a.adset_name as object_name,
        DATE_PART('hour', i.date_start) as hour,
        AVG(i.ctr) as avg_ctr,
        AVG(CASE WHEN i.conversions > 0 THEN i.spend / i.conversions ELSE 0 END) as avg_cpa,
        SUM(i.spend) as total_spend,
        COUNT(*) as data_points
      FROM marketing.fb_insights i
      JOIN marketing.fb_ad_sets a ON i.object_id = a.adset_id
      WHERE i.tenant_id = $1
        AND i.object_type = 'adset'
        AND i.date_start >= NOW() - INTERVAL '30 days'
      GROUP BY i.object_id, a.adset_name, DATE_PART('hour', i.date_start)
      HAVING COUNT(*) >= 3
    `, [tenantId]);
    
    if (hourlyData.rows.length < 20) return recommendations;
    
    // Group by ad set and analyze patterns
    const adsetHourlyPerf: { [key: string]: { hours: any[], name: string } } = {};
    
    for (const row of hourlyData.rows) {
      if (!adsetHourlyPerf[row.object_id]) {
        adsetHourlyPerf[row.object_id] = { hours: [], name: row.object_name };
      }
      adsetHourlyPerf[row.object_id].hours.push({
        hour: parseInt(row.hour),
        ctr: parseFloat(row.avg_ctr || '0'),
        cpa: parseFloat(row.avg_cpa || '0'),
        spend: parseFloat(row.total_spend || '0'),
      });
    }
    
    // Find ad sets with clear temporal patterns
    for (const [adsetId, data] of Object.entries(adsetHourlyPerf)) {
      if (data.hours.length < 6) continue;
      
      const sortedHours = data.hours.sort((a, b) => b.cpa - a.cpa);
      const worstHours = sortedHours.slice(0, 3);
      const bestHours = sortedHours.slice(-3);
      
      const worstAvgCPA = worstHours.reduce((sum, h) => sum + h.cpa, 0) / worstHours.length;
      const bestAvgCPA = bestHours.reduce((sum, h) => sum + h.cpa, 0) / bestHours.length;
      
      // If worst hours are 50%+ worse than best hours
      if (worstAvgCPA > bestAvgCPA * 1.5 && worstAvgCPA > 10) {
        const worstHoursList = worstHours.map(h => `${h.hour}:00`).join(', ');
        const totalWastedSpend = worstHours.reduce((sum, h) => sum + h.spend, 0);
        
        recommendations.push({
          id: `temporal_${adsetId}`,
          type: 'temporal_optimization',
          priority: 'medium',
          impact: 'medium',
          title: 'Optimize Ad Scheduling',
          description: `"${data.name}" performs poorly during specific hours`,
          reasoning: `Hours ${worstHoursList} have 50%+ higher CPA ($${worstAvgCPA.toFixed(2)} vs $${bestAvgCPA.toFixed(2)})`,
          estimated_impact: `Save $${(totalWastedSpend * 0.5).toFixed(0)}/month by pausing during poor-performing hours`,
          object_type: 'adset',
          object_id: adsetId,
          object_name: data.name,
          action_label: `Adjust ad schedule to avoid hours: ${worstHoursList}`,
          potential_savings: totalWastedSpend * 0.5,
          created_at: new Date(),
        });
      }
    }
    
    return recommendations.slice(0, 3);
  }
  
  /**
   * Generate geographic optimization recommendations
   */
  private async generateGeographicRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Get ad sets with geographic targeting
    const geoData = await pool.query(`
      SELECT 
        a.adset_id,
        a.adset_name,
        a.targeting,
        m.spend,
        m.conversions,
        m.cpa,
        m.roas
      FROM marketing.fb_ad_sets a
      JOIN marketing.fb_aggregated_metrics m ON a.adset_id = m.object_id
      WHERE a.tenant_id = $1
        AND m.tenant_id = $1
        AND m.object_type = 'adset'
        AND m.time_window = $2
        AND m.spend > 100
        AND a.targeting IS NOT NULL
      ORDER BY m.spend DESC
      LIMIT 20
    `, [tenantId, timeWindow]);
    
    if (geoData.rows.length < 3) return recommendations;
    
    for (const row of geoData.rows.slice(0, 5)) {
      const targeting = row.targeting;
      const cpa = parseFloat(row.cpa || '0');
      const roas = parseFloat(row.roas || '0');
      const spend = parseFloat(row.spend || '0');
      
      if (!targeting || !targeting.geo_locations) continue;
      
      const geoLocations = targeting.geo_locations;
      const locationCount = 
        (geoLocations.countries?.length || 0) +
        (geoLocations.regions?.length || 0) +
        (geoLocations.cities?.length || 0);
      
      // If targeting multiple locations with poor performance
      if (locationCount > 3 && (roas < 1.5 || cpa > 15)) {
        let locationDesc = '';
        if (geoLocations.countries && geoLocations.countries.length > 1) {
          locationDesc = `${geoLocations.countries.length} countries`;
        } else if (geoLocations.regions && geoLocations.regions.length > 2) {
          locationDesc = `${geoLocations.regions.length} regions`;
        } else if (geoLocations.cities && geoLocations.cities.length > 3) {
          locationDesc = `${geoLocations.cities.length} cities`;
        }
        
        if (locationDesc) {
          recommendations.push({
            id: `geo_${row.adset_id}`,
            type: 'geographic_optimization',
            priority: 'medium',
            impact: 'medium',
            title: 'Optimize Geographic Targeting',
            description: `"${row.adset_name}" targeting ${locationDesc} with inconsistent performance`,
            reasoning: `Current ROAS: ${roas.toFixed(2)}x, CPA: $${cpa.toFixed(2)}. Multiple locations may be diluting performance`,
            estimated_impact: 'Analyze location breakdown and pause underperforming areas',
            object_type: 'adset',
            object_id: row.adset_id,
            object_name: row.adset_name,
            action_label: `Review location performance data and narrow targeting to best-performing areas`,
            potential_savings: spend * 0.2,
            created_at: new Date(),
          });
        }
      }
      
      // If targeting very broadly with good performance, suggest expansion
      if (locationCount === 1 && roas > 2.5 && spend > 500) {
        const singleLocation = geoLocations.countries?.[0] || geoLocations.regions?.[0]?.name || geoLocations.cities?.[0]?.name;
        
        if (singleLocation) {
          recommendations.push({
            id: `geo_expand_${row.adset_id}`,
            type: 'geographic_optimization',
            priority: 'low',
            impact: 'high',
            title: 'Expand Geographic Targeting',
            description: `"${row.adset_name}" performing well in single location`,
            reasoning: `ROAS: ${roas.toFixed(2)}x in ${singleLocation}. Consider testing similar markets`,
            estimated_impact: 'Potential to 2-3x conversions by expanding to similar regions',
            object_type: 'adset',
            object_id: row.adset_id,
            object_name: row.adset_name,
            action_label: `Test expansion to similar geographic markets`,
            potential_gain: parseFloat(row.conversions || '0') * 2,
            created_at: new Date(),
          });
        }
      }
    }
    
    return recommendations.slice(0, 4);
  }
  
  /**
   * Generate ad pause recommendations for underperforming individual ads
   */
  private async generateAdPauseRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Find ads with poor performance (bottom 25%)
    const poorPerformers = scores
      .filter(ad => ad.overall_score < 40)
      .slice(0, 5);
    
    for (const ad of poorPerformers) {
      // Get metrics and parent info
      const metricsResult = await pool.query(`
        SELECT m.spend, m.conversions, m.ctr, m.cpc, m.cpa,
               ads.adset_id, a.campaign_id,
               ads.adset_name,
               c.campaign_name
        FROM marketing.fb_aggregated_metrics m
        LEFT JOIN marketing.fb_ads a ON a.ad_id = m.object_id AND a.tenant_id = m.tenant_id
        LEFT JOIN marketing.fb_ad_sets ads ON ads.id = a.fb_adset_id AND ads.tenant_id = m.tenant_id
        LEFT JOIN marketing.fb_campaigns c ON c.campaign_id = a.campaign_id AND c.tenant_id = m.tenant_id
        WHERE m.tenant_id = $1 AND m.object_id = $2 AND m.object_type = 'ad' AND m.time_window = $3
      `, [tenantId, ad.object_id, timeWindow]);
      
      const row = metricsResult.rows[0];
      const spend = parseFloat(row?.spend || '0');
      const ctr = parseFloat(row?.ctr || '0');
      const cpc = parseFloat(row?.cpc || '0');
      const cpa = parseFloat(row?.cpa || '0');
      const conversions = parseFloat(row?.conversions || '0');
      
      if (spend < 50) continue; // Skip low-spend ads
      
      // IMPORTANT: Skip ads with strong absolute performance metrics
      // Even if relative score is low, these are genuinely good performers
      const hasHighConversions = conversions >= 20; // Significant conversion volume
      const hasLowCPA = cpa > 0 && cpa < 15; // Efficient cost per acquisition
      const hasHighCTR = ctr > 5; // Well above typical 1-2% CTR
      
      // If the ad meets 2+ of these criteria, it's performing well - don't flag it
      const strongMetrics = [hasHighConversions, hasLowCPA, hasHighCTR].filter(Boolean).length;
      if (strongMetrics >= 2) {
        console.log(`Skipping ad "${ad.object_name}" from pause recommendation - strong absolute metrics: ${conversions} conversions, $${cpa.toFixed(2)} CPA, ${ctr.toFixed(2)}% CTR`);
        continue;
      }
      
      recommendations.push({
        id: `ad_pause_${ad.object_id}`,
        type: 'ad_pause',
        priority: 'medium',
        impact: 'medium',
        title: 'Pause Underperforming Ad',
        description: `Ad "${ad.object_name}" is underperforming`,
        reasoning: `Performance score: ${ad.overall_score}/100, CTR: ${ctr.toFixed(2)}%, CPC: $${cpc.toFixed(2)}`,
        estimated_impact: `Save ~$${(spend * 0.4).toFixed(0)} by pausing this ad`,
        object_type: 'ad',
        object_id: ad.object_id,
        object_name: ad.object_name,
        campaign_id: row?.campaign_id,
        campaign_name: row?.campaign_name,
        adset_id: row?.adset_id,
        adset_name: row?.adset_name,
        action_label: `Pause this ad and test new creative`,
        potential_savings: spend * 0.4,
        score_details: {
          overall_score: ad.overall_score,
          efficiency_score: ad.efficiency_score,
          performance_score: ad.performance_score,
          quality_score: ad.quality_score,
          volume_score: ad.volume_score,
          performance_tier: ad.performance_tier,
        },
        created_at: new Date(),
      });
    }
    
    return recommendations.slice(0, 3);
  }
  
  /**
   * Generate ad creative refresh recommendations for ads showing fatigue
   */
  private async generateAdRefreshRecommendations(
    tenantId: string,
    scores: PerformanceScore[],
    timeWindow: string
  ): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];
    
    // Look for ads with declining performance or high frequency
    for (const ad of scores.slice(0, 10)) {
      // Get ad details, metrics and parent info
      const adDetailsResult = await pool.query(`
        SELECT a.ad_id, a.ad_name, a.created_time, ads.adset_id, a.campaign_id,
               ads.adset_name,
               c.campaign_name
        FROM marketing.fb_ads a
        LEFT JOIN marketing.fb_ad_sets ads ON ads.id = a.fb_adset_id AND ads.tenant_id = a.tenant_id
        LEFT JOIN marketing.fb_campaigns c ON c.campaign_id = a.campaign_id AND c.tenant_id = a.tenant_id
        WHERE a.ad_id = $1 AND a.tenant_id = $2
      `, [ad.object_id, tenantId]);
      
      if (adDetailsResult.rows.length === 0) continue;
      
      const adDetails = adDetailsResult.rows[0];
      const createdTime = new Date(adDetails.created_time);
      const daysSinceCreated = Math.floor((Date.now() - createdTime.getTime()) / (1000 * 60 * 60 * 24));
      
      // Get frequency if available
      const metricsResult = await pool.query(`
        SELECT frequency, impressions, spend
        FROM marketing.fb_aggregated_metrics
        WHERE tenant_id = $1 AND object_id = $2 AND object_type = 'ad' AND time_window = $3
      `, [tenantId, ad.object_id, timeWindow]);
      
      const frequency = parseFloat(metricsResult.rows[0]?.frequency || '0');
      const impressions = parseFloat(metricsResult.rows[0]?.impressions || '0');
      const spend = parseFloat(metricsResult.rows[0]?.spend || '0');
      
      if (spend < 100) continue; // Skip low-spend ads
      
      // Recommend refresh if ad is old (>60 days) or high frequency (>5)
      if (daysSinceCreated > 60 || frequency > 5) {
        let reasoning = '';
        if (daysSinceCreated > 60 && frequency > 5) {
          reasoning = `Ad is ${daysSinceCreated} days old with ${frequency.toFixed(1)}x frequency - likely experiencing creative fatigue`;
        } else if (daysSinceCreated > 60) {
          reasoning = `Ad is ${daysSinceCreated} days old - may benefit from fresh creative`;
        } else {
          reasoning = `High frequency (${frequency.toFixed(1)}x) indicates audience saturation`;
        }
        
        recommendations.push({
          id: `ad_refresh_${ad.object_id}`,
          type: 'ad_refresh',
          priority: frequency > 7 ? 'high' : 'medium',
          impact: 'medium',
          title: 'Refresh Ad Creative',
          description: `Ad "${ad.object_name}" may be experiencing creative fatigue`,
          reasoning,
          estimated_impact: `Refreshing creative could improve performance by 20-40%`,
          object_type: 'ad',
          object_id: ad.object_id,
          object_name: ad.object_name,
          campaign_id: adDetails.campaign_id,
          campaign_name: adDetails.campaign_name,
          adset_id: adDetails.adset_id,
          adset_name: adDetails.adset_name,
          action_label: `Create new ad variation with fresh creative`,
          potential_gain: impressions * 0.001, // Estimate potential conversion gain
          created_at: new Date(),
        });
      }
    }
    
    return recommendations.slice(0, 3);
  }
  
  /**
   * Get spend data for campaigns
   */
  private async getSpendData(
    tenantId: string,
    campaignIds: string[],
    timeWindow: string
  ): Promise<{ [key: string]: number }> {
    const result = await pool.query(`
      SELECT object_id, SUM(spend) as total_spend
      FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND object_type = 'campaign'
        AND object_id = ANY($2)
        AND time_window = $3
      GROUP BY object_id
    `, [tenantId, campaignIds, timeWindow]);
    
    const spendMap: { [key: string]: number } = {};
    for (const row of result.rows) {
      spendMap[row.object_id] = parseFloat(row.total_spend) || 0;
    }
    
    return spendMap;
  }
  
  /**
   * Get account average CPC
   */
  private async getAccountAverageCPC(tenantId: string, timeWindow: string): Promise<number> {
    const result = await pool.query(`
      SELECT AVG(cpc) as avg_cpc
      FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND time_window = $2
        AND cpc > 0
    `, [tenantId, timeWindow]);
    
    return parseFloat(result.rows[0]?.avg_cpc) || 1;
  }
  
  /**
   * Get account average CTR
   */
  private async getAccountAverageCTR(tenantId: string, timeWindow: string): Promise<number> {
    const result = await pool.query(`
      SELECT AVG(ctr) as avg_ctr
      FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND time_window = $2
        AND ctr > 0
    `, [tenantId, timeWindow]);
    
    return parseFloat(result.rows[0]?.avg_ctr) || 1;
  }
  
  /**
   * Get account average CPA
   */
  private async getAccountAverageCPA(tenantId: string, timeWindow: string): Promise<number> {
    const result = await pool.query(`
      SELECT AVG(cpa) as avg_cpa
      FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND time_window = $2
        AND cpa > 0
    `, [tenantId, timeWindow]);
    
    return parseFloat(result.rows[0]?.avg_cpa) || 10;
  }
  
  /**
   * Generate summary of recommendations
   */
  generateSummary(recommendations: Recommendation[]): RecommendationSummary {
    const summary: RecommendationSummary = {
      total_recommendations: recommendations.length,
      by_priority: {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
      },
      by_type: {},
      total_potential_savings: 0,
      total_potential_gain: 0,
    };
    
    for (const rec of recommendations) {
      summary.by_priority[rec.priority]++;
      summary.by_type[rec.type] = (summary.by_type[rec.type] || 0) + 1;
      
      if (rec.potential_savings) {
        summary.total_potential_savings += rec.potential_savings;
      }
      if (rec.potential_gain) {
        summary.total_potential_gain += rec.potential_gain;
      }
    }
    
    return summary;
  }
}

export const recommendationService = new RecommendationService();
