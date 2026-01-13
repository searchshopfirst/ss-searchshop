import { query } from '../db';

export interface AggregatedMetrics {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  inline_link_clicks: number;
  unique_clicks: number;
  conversions: number;
  conversion_value: number;
  video_views: number;
  video_p25_watched: number;
  video_p50_watched: number;
  video_p75_watched: number;
  video_p100_watched: number;
  frequency: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpa: number;
  roas: number;
  days_active_in_window: number;
  last_activity_date: string | null;
}

export class FacebookAggregationService {
  async computeAggregatedMetrics(
    tenantId: string,
    objectId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    timeWindow: '3d' | '7d' | '30d'
  ): Promise<AggregatedMetrics> {
    // Facebook's "Last N Days" excludes current day completely
    // "Last 7 Days" on Nov 28 = Nov 21-27 (yesterday back 7 days)
    const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - 1); // Yesterday
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days); // N days back from today
    
    // Fetch insights for the time window
    // Extract leads and other meaningful conversions from the actions JSON field
    const result = await query(`
      SELECT 
        COALESCE(SUM(spend), 0) as spend,
        COALESCE(SUM(impressions), 0) as impressions,
        COALESCE(SUM(reach), 0) as reach,
        COALESCE(SUM(clicks), 0) as clicks,
        COALESCE(SUM(inline_link_clicks), 0) as inline_link_clicks,
        COALESCE(SUM(unique_clicks), 0) as unique_clicks,
        COALESCE(
          SUM(
            COALESCE((
              SELECT SUM((elem->>'value')::int)
              FROM jsonb_array_elements(COALESCE(actions, '[]'::jsonb)) elem
              WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ), 0
        ) as conversions,
        COALESCE(SUM((action_values->>'omni_purchase')::numeric), 0) as conversion_value,
        COALESCE(SUM((actions->'video_view'->>'value')::bigint), 0) as video_views,
        COALESCE(SUM((actions->'video_p25_watched_actions'->>'value')::bigint), 0) as video_p25_watched,
        COALESCE(SUM((actions->'video_p50_watched_actions'->>'value')::bigint), 0) as video_p50_watched,
        COALESCE(SUM((actions->'video_p75_watched_actions'->>'value')::bigint), 0) as video_p75_watched,
        COALESCE(SUM((actions->'video_p100_watched_actions'->>'value')::bigint), 0) as video_p100_watched,
        COALESCE(AVG(frequency), 0) as avg_frequency,
        COUNT(DISTINCT date_start) as days_active,
        MAX(date_start) as last_activity_date
      FROM marketing.fb_insights
      WHERE tenant_id = $1
        AND object_id = $2
        AND object_type = $3
        AND date_start >= $4
        AND date_start <= $5
    `, [tenantId, objectId, objectType, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]);

    if (result.rows.length === 0 || result.rows[0].impressions === '0') {
      return {
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        inline_link_clicks: 0,
        unique_clicks: 0,
        conversions: 0,
        conversion_value: 0,
        video_views: 0,
        video_p25_watched: 0,
        video_p50_watched: 0,
        video_p75_watched: 0,
        video_p100_watched: 0,
        frequency: 0,
        ctr: 0,
        cpc: 0,
        cpm: 0,
        cpa: 0,
        roas: 0,
        days_active_in_window: 0,
        last_activity_date: null
      };
    }

    const row = result.rows[0];
    const spend = parseFloat(row.spend || '0');
    const impressions = parseInt(row.impressions || '0');
    const reach = parseInt(row.reach || '0');
    const clicks = parseInt(row.clicks || '0');
    const inline_link_clicks = parseInt(row.inline_link_clicks || '0');
    const unique_clicks = parseInt(row.unique_clicks || '0');
    const conversions = parseInt(row.conversions || '0');
    const conversion_value = parseFloat(row.conversion_value || '0');
    const video_views = parseInt(row.video_views || '0');
    const video_p25_watched = parseInt(row.video_p25_watched || '0');
    const video_p50_watched = parseInt(row.video_p50_watched || '0');
    const video_p75_watched = parseInt(row.video_p75_watched || '0');
    const video_p100_watched = parseInt(row.video_p100_watched || '0');
    const frequency = parseFloat(row.avg_frequency || '0');
    const days_active = parseInt(row.days_active || '0');

    // Calculate derived metrics
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    const cpc = clicks > 0 ? spend / clicks : 0;
    const cpm = impressions > 0 ? (spend / impressions) * 1000 : 0;
    const cpa = conversions > 0 ? spend / conversions : 0;
    const roas = spend > 0 ? conversion_value / spend : 0;

    return {
      spend,
      impressions,
      reach,
      clicks,
      inline_link_clicks,
      unique_clicks,
      conversions,
      conversion_value,
      video_views,
      video_p25_watched,
      video_p50_watched,
      video_p75_watched,
      video_p100_watched,
      frequency,
      ctr,
      cpc,
      cpm,
      cpa,
      roas,
      days_active_in_window: days_active,
      last_activity_date: row.last_activity_date || null
    };
  }

  async storeAggregatedMetrics(
    tenantId: string,
    objectId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    timeWindow: '3d' | '7d' | '30d',
    metrics: AggregatedMetrics,
    status?: string,
    objective?: string
  ): Promise<void> {
    await query(`
      INSERT INTO marketing.fb_aggregated_metrics (
        tenant_id, object_id, object_type, time_window,
        spend, impressions, reach, clicks, inline_link_clicks, unique_clicks,
        conversions, conversion_value, video_views, video_p25_watched, 
        video_p50_watched, video_p75_watched, video_p100_watched, frequency,
        ctr, cpc, cpm, cpa, roas,
        days_active_in_window, last_activity_date, status, objective,
        computed_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18,
        $19, $20, $21, $22, $23, $24, $25, $26, $27, NOW(), NOW()
      )
      ON CONFLICT (tenant_id, object_id, object_type, time_window) 
      DO UPDATE SET
        spend = $5, impressions = $6, reach = $7, clicks = $8, 
        inline_link_clicks = $9, unique_clicks = $10,
        conversions = $11, conversion_value = $12, video_views = $13, 
        video_p25_watched = $14, video_p50_watched = $15, 
        video_p75_watched = $16, video_p100_watched = $17, frequency = $18,
        ctr = $19, cpc = $20, cpm = $21, cpa = $22, roas = $23,
        days_active_in_window = $24, last_activity_date = $25, 
        status = $26, objective = $27, updated_at = NOW()
    `, [
      tenantId, objectId, objectType, timeWindow,
      metrics.spend, metrics.impressions, metrics.reach, metrics.clicks,
      metrics.inline_link_clicks, metrics.unique_clicks,
      metrics.conversions, metrics.conversion_value, metrics.video_views,
      metrics.video_p25_watched, metrics.video_p50_watched,
      metrics.video_p75_watched, metrics.video_p100_watched, metrics.frequency,
      metrics.ctr, metrics.cpc, metrics.cpm, metrics.cpa, metrics.roas,
      metrics.days_active_in_window, metrics.last_activity_date,
      status || null, objective || null
    ]);
  }

  async computeAndStoreAllWindows(
    tenantId: string,
    objectId: string,
    objectType: 'campaign' | 'adset' | 'ad',
    status?: string,
    objective?: string
  ): Promise<void> {
    const windows: ('3d' | '7d' | '30d')[] = ['3d', '7d', '30d'];
    
    for (const window of windows) {
      const metrics = await this.computeAggregatedMetrics(
        tenantId,
        objectId,
        objectType,
        window
      );
      
      await this.storeAggregatedMetrics(
        tenantId,
        objectId,
        objectType,
        window,
        metrics,
        status,
        objective
      );
    }
  }
}

export const facebookAggregationService = new FacebookAggregationService();
