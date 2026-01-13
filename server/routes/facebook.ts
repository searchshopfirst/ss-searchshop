import { Router } from 'express';
import { query } from '../db';
import { facebookService } from '../services/facebook';
import { aiInsightsService } from '../services/ai-insights';
import { facebookAggregationService } from '../services/facebook-aggregation';
import { adVariationGenerator } from '../services/ad-variation-generator';
import { facebookAdCreator } from '../services/facebook-ad-creator';
import { adTargetingRecommendationsService } from '../services/ad-targeting-recommendations';
import { stockImageService } from '../services/stock-image';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomBytes } from 'crypto';

const router = Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueId = randomBytes(8).toString('hex');
    const ext = path.extname(file.originalname);
    cb(null, `ad-image-${uniqueId}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPG, PNG, WebP, and GIF are allowed.'));
    }
  }
});

// Upload custom image for ad variations
router.post('/api/facebook/upload-image', upload.single('image'), async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Return the URL path to access the uploaded file
    const imageUrl = `/uploads/${req.file.filename}`;
    
    res.json({
      success: true,
      url: imageUrl,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  } catch (error: any) {
    console.error('Error uploading image:', error);
    res.status(500).json({ error: error.message || 'Failed to upload image' });
  }
});

// Log Facebook configuration status at startup
console.log('=== FACEBOOK ROUTES LOADED ===');
console.log('Facebook service configured:', facebookService.isConfigured());

// Get available Facebook ad accounts from Facebook API (not yet connected)
router.get('/api/facebook/accounts/available', async (req, res) => {
  console.log('=== /api/facebook/accounts/available called ===');
  try {
    const tenantId = req.session?.userId;
    console.log('[FB Available] Request from tenant:', tenantId);
    
    if (!tenantId) {
      console.log('[FB Available] Not authenticated - returning 401');
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const isConfigured = facebookService.isConfigured();
    console.log('[FB Available] Facebook service configured:', isConfigured);
    
    if (!isConfigured) {
      console.log('[FB Available] Facebook not configured - returning empty array');
      return res.json([]);
    }
    
    // Get all accounts from Facebook
    console.log('[FB Available] Calling facebookService.getAdAccounts()...');
    const fbAccounts = await facebookService.getAdAccounts();
    console.log('[FB Available] Got accounts from FB:', fbAccounts?.length || 0);

    // Get already connected accounts
    const connectedResult = await query(`
      SELECT account_id FROM marketing.fb_ad_accounts
      WHERE tenant_id = $1
    `, [tenantId]);

    const connectedIds = new Set(connectedResult.rows.map((r: any) => r.account_id));

    // Mark which accounts are already connected
    const accountsWithStatus = fbAccounts.map((account: any) => ({
      ...account,
      is_connected: connectedIds.has(account.account_id)
    }));

    res.json(accountsWithStatus);
  } catch (error: any) {
    console.error('Error fetching available Facebook accounts:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get connected Facebook ad accounts
router.get('/api/facebook/accounts', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT * FROM marketing.fb_ad_accounts
      WHERE tenant_id = $1
      ORDER BY created_at DESC
    `, [tenantId]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching Facebook accounts:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get a single Facebook ad account by ID
router.get('/api/facebook/accounts/:accountId', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT * FROM marketing.fb_ad_accounts
      WHERE id = $1 AND tenant_id = $2
    `, [accountId, tenantId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching Facebook account:', error);
    res.status(500).json({ error: error.message });
  }
});

// Connect a specific Facebook ad account
router.post('/api/facebook/accounts/connect', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { accountId } = req.body;
    if (!accountId) {
      return res.status(400).json({ error: 'Account ID is required' });
    }

    // Get account details from Facebook
    const fbAccounts = await facebookService.getAdAccounts();
    const account = fbAccounts.find((a: any) => a.account_id === accountId);

    if (!account) {
      return res.status(404).json({ error: 'Account not found in Facebook' });
    }

    // Save to database
    await query(`
      INSERT INTO marketing.fb_ad_accounts (
        tenant_id, account_id, account_name, currency, 
        timezone_name, account_status, last_synced_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
      ON CONFLICT (tenant_id, account_id) DO UPDATE SET
        account_name = EXCLUDED.account_name,
        currency = EXCLUDED.currency,
        timezone_name = EXCLUDED.timezone_name,
        account_status = EXCLUDED.account_status,
        last_synced_at = NOW(),
        updated_at = NOW()
    `, [
      tenantId,
      account.account_id,
      account.name,
      account.currency,
      account.timezone_name,
      account.account_status
    ]);

    res.json({ success: true, account });
  } catch (error: any) {
    console.error('Error connecting Facebook account:', error);
    res.status(500).json({ error: error.message });
  }
});

// Disconnect a specific Facebook ad account
router.post('/api/facebook/accounts/disconnect', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { accountId } = req.body;
    if (!accountId) {
      return res.status(400).json({ error: 'Account ID is required' });
    }

    console.log(`🗑️ DELETE REQUEST - accountId: ${accountId}, tenantId: ${tenantId}, type: ${typeof accountId}`);

    // Delete the account and all associated data
    // Note: accountId is the Facebook account ID (e.g., 'act_123456'), not the database UUID
    const deleteResult = await query(`
      DELETE FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
      RETURNING id, account_id, account_name
    `, [accountId, tenantId]);

    console.log(`✅ DELETE RESULT - rowCount: ${deleteResult.rowCount}, deleted: ${JSON.stringify(deleteResult.rows)}`);

    if (deleteResult.rowCount === 0) {
      console.warn(`⚠️ WARNING: No record found with account_id=${accountId} for tenant=${tenantId}`);
      return res.status(404).json({ error: 'Account not found' });
    }

    res.json({ success: true, deleted: deleteResult.rows[0] });
  } catch (error: any) {
    console.error('Error disconnecting Facebook account:', error);
    res.status(500).json({ error: error.message });
  }
});

// Sync all connected Facebook accounts (main sync endpoint)
router.post('/api/facebook/sync', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get all connected accounts for this tenant
    const accountsResult = await query(`
      SELECT id, account_id, account_name FROM marketing.fb_ad_accounts
      WHERE tenant_id = $1
    `, [tenantId]);

    if (accountsResult.rows.length === 0) {
      return res.json({ 
        success: true, 
        message: 'No accounts to sync',
        accounts: 0 
      });
    }

    console.log(`🔄 Starting sync for ${accountsResult.rows.length} account(s)...`);

    // Return immediately - sync will run in background
    res.json({ 
      success: true, 
      message: `Sync started for ${accountsResult.rows.length} account(s)`,
      accounts: accountsResult.rows.length,
      status: 'syncing'
    });

    // Run sync in background for each account
    for (const account of accountsResult.rows) {
      (async () => {
        try {
          const fbAccountId = `act_${account.account_id}`;
          console.log(`📢 Syncing account: ${account.account_name} (${fbAccountId})`);
          
          // Get all campaigns
          const allCampaigns = await facebookService.getCampaigns(fbAccountId);
          console.log(`📢 Retrieved ${allCampaigns.length} total campaigns from Facebook API`);
          
          // Only sync ACTIVE campaigns to avoid rate limits
          const campaigns = allCampaigns.filter((c: any) => c.status === 'ACTIVE');
          console.log(`📢 Syncing ${campaigns.length} ACTIVE campaigns...`);

          let totalCampaigns = 0, totalAdSets = 0, totalAds = 0;

          const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
          let totalInsights = 0;

          for (const campaign of campaigns) {
            // Store campaign and get database ID
            const campaignResult = await query(`
              INSERT INTO marketing.fb_campaigns (
                tenant_id, fb_account_id, campaign_id, campaign_name,
                objective, status, daily_budget, lifetime_budget,
                start_time, stop_time, created_time, updated_time, last_synced_at
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
              ON CONFLICT (tenant_id, campaign_id) DO UPDATE SET
                campaign_name = EXCLUDED.campaign_name,
                objective = EXCLUDED.objective,
                status = EXCLUDED.status,
                daily_budget = EXCLUDED.daily_budget,
                lifetime_budget = EXCLUDED.lifetime_budget,
                start_time = EXCLUDED.start_time,
                stop_time = EXCLUDED.stop_time,
                updated_time = EXCLUDED.updated_time,
                last_synced_at = NOW()
              RETURNING id
            `, [
              tenantId,
              account.id,
              campaign.id,
              campaign.name,
              campaign.objective,
              campaign.status,
              campaign.daily_budget ? parseFloat(campaign.daily_budget) / 100 : null,
              campaign.lifetime_budget ? parseFloat(campaign.lifetime_budget) / 100 : null,
              campaign.start_time || null,
              campaign.stop_time || null,
              campaign.created_time,
              campaign.updated_time
            ]);
            const dbCampaignId = campaignResult.rows[0]?.id;
            totalCampaigns++;

            // Sync campaign insights
            try {
              const insights = await facebookService.getInsights(campaign.id, 'last_30d', 'campaign');
              if (insights && insights.length > 0) {
                for (const insight of insights) {
                  await query(`
                    INSERT INTO marketing.fb_insights (
                      tenant_id, object_id, object_type, date_start, date_stop,
                      impressions, clicks, spend, reach, frequency,
                      cpm, cpc, ctr, actions, conversions, cost_per_conversion,
                      purchase_roas, inline_link_clicks, unique_clicks, action_values
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                    ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                      impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                      cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                      cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                      unique_clicks = $19, action_values = $20, updated_at = NOW()
                  `, [
                    tenantId, campaign.id, 'campaign',
                    insight.date_start || new Date().toISOString().split('T')[0],
                    insight.date_stop || new Date().toISOString().split('T')[0],
                    parseInt(insight.impressions || '0'),
                    parseInt(insight.clicks || '0'),
                    parseFloat(insight.spend || '0'),
                    parseInt(insight.reach || '0'),
                    parseFloat(insight.frequency || '0'),
                    parseFloat(insight.cpm || '0'),
                    parseFloat(insight.cpc || '0'),
                    parseFloat(insight.ctr || '0'),
                    JSON.stringify(insight.actions || []),
                    parseInt(insight.conversions || '0'),
                    parseFloat(insight.cost_per_conversion || '0'),
                    parseFloat(insight.purchase_roas || '0'),
                    parseInt(insight.inline_link_clicks || '0'),
                    parseInt(insight.unique_clicks || '0'),
                    JSON.stringify(insight.action_values || [])
                  ]);
                  totalInsights++;
                }
              }
            } catch (insightError: any) {
              console.error(`Error syncing insights for campaign ${campaign.id}:`, insightError.message);
            }

            await delay(200);

            // Sync ad sets for this campaign
            try {
              const adSets = await facebookService.getAdSets(campaign.id);
              for (const adSet of adSets) {
                const adSetResult = await query(`
                  INSERT INTO marketing.fb_ad_sets (
                    tenant_id, fb_campaign_id, adset_id, adset_name, campaign_id,
                    status, daily_budget, lifetime_budget, bid_amount,
                    billing_event, optimization_goal, targeting,
                    start_time, end_time, created_time, updated_time, last_synced_at
                  ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW())
                  ON CONFLICT (tenant_id, adset_id) DO UPDATE SET
                    adset_name = EXCLUDED.adset_name,
                    status = EXCLUDED.status,
                    daily_budget = EXCLUDED.daily_budget,
                    lifetime_budget = EXCLUDED.lifetime_budget,
                    bid_amount = EXCLUDED.bid_amount,
                    billing_event = EXCLUDED.billing_event,
                    optimization_goal = EXCLUDED.optimization_goal,
                    targeting = EXCLUDED.targeting,
                    start_time = EXCLUDED.start_time,
                    end_time = EXCLUDED.end_time,
                    updated_time = EXCLUDED.updated_time,
                    last_synced_at = NOW()
                  RETURNING id
                `, [
                  tenantId,
                  dbCampaignId,
                  adSet.id,
                  adSet.name,
                  campaign.id,
                  adSet.status,
                  adSet.daily_budget ? parseFloat(adSet.daily_budget) / 100 : null,
                  adSet.lifetime_budget ? parseFloat(adSet.lifetime_budget) / 100 : null,
                  adSet.bid_amount ? parseFloat(adSet.bid_amount) / 100 : null,
                  adSet.billing_event,
                  adSet.optimization_goal,
                  JSON.stringify(adSet.targeting || {}),
                  adSet.start_time || null,
                  adSet.end_time || null,
                  adSet.created_time,
                  adSet.updated_time
                ]);
                const dbAdSetId = adSetResult.rows[0]?.id;
                totalAdSets++;

                // Sync ad set insights
                try {
                  const adSetInsights = await facebookService.getInsights(adSet.id, 'last_30d', 'adset');
                  if (adSetInsights && adSetInsights.length > 0) {
                    for (const insight of adSetInsights) {
                      await query(`
                        INSERT INTO marketing.fb_insights (
                          tenant_id, object_id, object_type, date_start, date_stop,
                          impressions, clicks, spend, reach, frequency,
                          cpm, cpc, ctr, actions, conversions, cost_per_conversion,
                          purchase_roas, inline_link_clicks, unique_clicks, action_values
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                        ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                          impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                          cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                          cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                          unique_clicks = $19, action_values = $20, updated_at = NOW()
                      `, [
                        tenantId, adSet.id, 'adset',
                        insight.date_start || new Date().toISOString().split('T')[0],
                        insight.date_stop || new Date().toISOString().split('T')[0],
                        parseInt(insight.impressions || '0'),
                        parseInt(insight.clicks || '0'),
                        parseFloat(insight.spend || '0'),
                        parseInt(insight.reach || '0'),
                        parseFloat(insight.frequency || '0'),
                        parseFloat(insight.cpm || '0'),
                        parseFloat(insight.cpc || '0'),
                        parseFloat(insight.ctr || '0'),
                        JSON.stringify(insight.actions || []),
                        parseInt(insight.conversions || '0'),
                        parseFloat(insight.cost_per_conversion || '0'),
                        parseFloat(insight.purchase_roas || '0'),
                        parseInt(insight.inline_link_clicks || '0'),
                        parseInt(insight.unique_clicks || '0'),
                        JSON.stringify(insight.action_values || [])
                      ]);
                      totalInsights++;
                    }
                  }
                } catch (adSetInsightError: any) {
                  console.error(`Error syncing ad set insights for ${adSet.id}:`, adSetInsightError.message);
                }

                await delay(100);

                // Sync ads for this ad set
                try {
                  const ads = await facebookService.getAds(adSet.id);
                  for (const ad of ads) {
                    await query(`
                      INSERT INTO marketing.fb_ads (
                        tenant_id, fb_adset_id, ad_id, ad_name, adset_id, campaign_id,
                        status, creative_id, tracking_specs,
                        created_time, updated_time, last_synced_at
                      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
                      ON CONFLICT (tenant_id, ad_id) DO UPDATE SET
                        ad_name = EXCLUDED.ad_name,
                        status = EXCLUDED.status,
                        creative_id = EXCLUDED.creative_id,
                        tracking_specs = EXCLUDED.tracking_specs,
                        updated_time = EXCLUDED.updated_time,
                        last_synced_at = NOW()
                    `, [
                      tenantId,
                      dbAdSetId,
                      ad.id,
                      ad.name,
                      adSet.id,
                      campaign.id,
                      ad.status,
                      ad.creative?.id || null,
                      JSON.stringify(ad.tracking_specs || {}),
                      ad.created_time,
                      ad.updated_time
                    ]);
                    totalAds++;

                    // Sync ad insights
                    try {
                      const adInsights = await facebookService.getInsights(ad.id, 'last_30d', 'ad');
                      if (adInsights && adInsights.length > 0) {
                        for (const insight of adInsights) {
                          await query(`
                            INSERT INTO marketing.fb_insights (
                              tenant_id, object_id, object_type, date_start, date_stop,
                              impressions, clicks, spend, reach, frequency,
                              cpm, cpc, ctr, actions, conversions, cost_per_conversion,
                              purchase_roas, inline_link_clicks, unique_clicks, action_values
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                            ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                              impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                              cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                              cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                              unique_clicks = $19, action_values = $20, updated_at = NOW()
                          `, [
                            tenantId, ad.id, 'ad',
                            insight.date_start || new Date().toISOString().split('T')[0],
                            insight.date_stop || new Date().toISOString().split('T')[0],
                            parseInt(insight.impressions || '0'),
                            parseInt(insight.clicks || '0'),
                            parseFloat(insight.spend || '0'),
                            parseInt(insight.reach || '0'),
                            parseFloat(insight.frequency || '0'),
                            parseFloat(insight.cpm || '0'),
                            parseFloat(insight.cpc || '0'),
                            parseFloat(insight.ctr || '0'),
                            JSON.stringify(insight.actions || []),
                            parseInt(insight.conversions || '0'),
                            parseFloat(insight.cost_per_conversion || '0'),
                            parseFloat(insight.purchase_roas || '0'),
                            parseInt(insight.inline_link_clicks || '0'),
                            parseInt(insight.unique_clicks || '0'),
                            JSON.stringify(insight.action_values || [])
                          ]);
                          totalInsights++;
                        }
                      }
                    } catch (adInsightError: any) {
                      console.error(`Error syncing ad insights for ${ad.id}:`, adInsightError.message);
                    }
                  }
                } catch (adError: any) {
                  console.error(`Error syncing ads for adset ${adSet.id}:`, adError.message);
                }
              }
            } catch (adSetError: any) {
              console.error(`Error syncing ad sets for campaign ${campaign.id}:`, adSetError.message);
            }

            // Delay between campaigns to avoid rate limits
            await delay(300);
          }

          // Update last_synced_at on the account
          await query(`
            UPDATE marketing.fb_ad_accounts 
            SET last_synced_at = NOW(), updated_at = NOW()
            WHERE id = $1
          `, [account.id]);

          console.log(`✅ Sync complete for ${account.account_name}: ${totalCampaigns} campaigns, ${totalAdSets} ad sets, ${totalAds} ads, ${totalInsights} insights`);
        } catch (syncError: any) {
          console.error(`Error syncing account ${account.account_name}:`, syncError.message);
        }
      })();
    }
  } catch (error: any) {
    console.error('Error starting sync:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get campaigns for an account
router.get('/api/facebook/accounts/:accountId/campaigns', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT c.*, 
        (SELECT json_agg(i.*) 
         FROM marketing.fb_insights i 
         WHERE i.object_id = c.campaign_id 
           AND i.object_type = 'campaign'
           AND i.date_start >= CURRENT_DATE - INTERVAL '30 days'
        ) as insights
      FROM marketing.fb_campaigns c
      WHERE c.fb_account_id = $1 AND c.tenant_id = $2
      ORDER BY c.created_time DESC
    `, [accountId, tenantId]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching campaigns:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all ad sets for an account (for overview dropdown)
router.get('/api/facebook/accounts/:accountId/all-adsets', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT s.adset_id, s.adset_name, s.status, c.campaign_name, c.campaign_id
      FROM marketing.fb_ad_sets s
      JOIN marketing.fb_campaigns c ON s.fb_campaign_id = c.id
      WHERE c.fb_account_id = $1 AND s.tenant_id = $2
      ORDER BY s.adset_name ASC
    `, [accountId, tenantId]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching ad sets:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all ads for an account (for overview dropdown)
router.get('/api/facebook/accounts/:accountId/all-ads', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT a.ad_id, a.ad_name, a.status, s.adset_name, s.adset_id, c.campaign_name, c.campaign_id
      FROM marketing.fb_ads a
      JOIN marketing.fb_ad_sets s ON a.fb_adset_id = s.id
      JOIN marketing.fb_campaigns c ON s.fb_campaign_id = c.id
      WHERE c.fb_account_id = $1 AND a.tenant_id = $2
      ORDER BY a.ad_name ASC
    `, [accountId, tenantId]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching ads:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test endpoint to diagnose ads for an ad set
router.get('/api/facebook/test-ads/:adSetId', async (req, res) => {
  try {
    const { adSetId } = req.params;
    console.log(`🔍 Testing Facebook API for ad set ${adSetId} - fetching ads...`);
    
    const ads = await facebookService.getAds(adSetId);
    console.log(`✅ Ad Set ${adSetId} returned ${ads.length} ads from Facebook API`);
    
    if (ads.length > 0) {
      console.log(`  First ad: ${ads[0].name} (${ads[0].id}), status: ${ads[0].status}`);
    }
    
    res.json({
      success: true,
      adSetId,
      count: ads.length,
      ads: ads.map((ad: any) => ({
        id: ad.id,
        name: ad.name,
        status: ad.status,
        effective_status: ad.effective_status,
        hasCreative: !!ad.creative,
        creativeId: ad.creative?.id
      }))
    });
  } catch (error: any) {
    console.error(`Error testing ads for ad set ${req.params.adSetId}:`, error);
    res.status(500).json({ error: error.message });
  }
});

// Test endpoint to sync ads for all ad sets in database (for debugging)
router.post('/api/facebook/test-sync-ads', async (req, res) => {
  try {
    console.log(`🔍 Starting test sync of ads for all ad sets...`);
    
    // Get all ad sets from database
    const adSetsResult = await query(`
      SELECT id, adset_id, adset_name, tenant_id FROM marketing.fb_ad_sets
    `);
    
    let totalAds = 0;
    const results: any[] = [];
    
    for (const adSet of adSetsResult.rows) {
      try {
        console.log(`📢 Fetching ads for ad set ${adSet.adset_name} (${adSet.adset_id})...`);
        const ads = await facebookService.getAds(adSet.adset_id);
        console.log(`📢 Retrieved ${ads.length} ads for ad set ${adSet.adset_id}`);
        
        for (const ad of ads) {
          console.log(`📢 Processing ad ${ad.name} (${ad.id}), has creative:`, !!ad.creative);
          
          await query(`
            INSERT INTO marketing.fb_ads (
              tenant_id, fb_adset_id, ad_id, ad_name, status,
              effective_status, configured_status, campaign_id,
              bid_amount, bid_type, conversion_specs, tracking_specs,
              ad_review_feedback, adlabels, recommendations,
              source_ad_id, issues_info,
              preview_link, created_time, updated_time, last_synced_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, NOW())
            ON CONFLICT (tenant_id, ad_id) DO UPDATE SET
              ad_name = $4, status = $5, effective_status = $6, configured_status = $7,
              campaign_id = $8, bid_amount = $9, bid_type = $10, conversion_specs = $11,
              tracking_specs = $12, ad_review_feedback = $13, adlabels = $14,
              recommendations = $15, source_ad_id = $16, issues_info = $17,
              preview_link = $18, updated_time = $20, last_synced_at = NOW()
          `, [
            adSet.tenant_id, adSet.id, ad.id, ad.name, ad.status,
            ad.effective_status || null,
            ad.configured_status || null,
            ad.campaign_id || null,
            ad.bid_amount ? parseFloat(ad.bid_amount) / 100 : null,
            ad.bid_type || null,
            JSON.stringify(ad.conversion_specs || []),
            JSON.stringify(ad.tracking_specs || []),
            JSON.stringify(ad.ad_review_feedback || {}),
            JSON.stringify(ad.adlabels || []),
            JSON.stringify(ad.recommendations || []),
            ad.source_ad_id || null,
            JSON.stringify(ad.issues_info || []),
            ad.preview_shareable_link || null,
            ad.created_time,
            ad.updated_time
          ]);
          totalAds++;
          
          // Store creative assets if available
          if (ad.creative) {
            try {
              let primaryText = null;
              let headline = null;
              let description = null;
              let caption = null;
              let ctaType = null;
              let destinationUrl = null;
              
              const storySpec = ad.creative.object_story_spec || {};
              const linkData = storySpec.link_data || {};
              const videoData = storySpec.video_data || {};
              
              if (!linkData.message && !videoData.message && ad.creative.effective_object_story_id) {
                console.log(`📞 Fetching post data for ${ad.creative.effective_object_story_id}`);
                const postData = await facebookService.getPostData(ad.creative.effective_object_story_id);
                
                if (postData) {
                  console.log(`  ✓ Got post data:`, { message: postData.message?.substring(0, 30), name: postData.name?.substring(0, 30) });
                  primaryText = postData.message || null;
                  headline = postData.name || null;
                  description = postData.description || null;
                  caption = postData.caption || null;
                  destinationUrl = postData.link || null;
                }
              }
              
              primaryText = primaryText || linkData.message || videoData.message || ad.creative.body || null;
              headline = headline || linkData.name || videoData.title || ad.creative.title || null;
              description = description || linkData.description || videoData.link_description || null;
              caption = caption || linkData.caption || null;
              ctaType = ctaType || linkData.call_to_action?.type || videoData.call_to_action?.type || ad.creative.call_to_action_type || null;
              destinationUrl = destinationUrl || linkData.link || videoData.call_to_action?.value?.link || ad.creative.link_url || null;
              
              const isVideo = !!ad.creative.video_id;
              const imageUrl = linkData.picture || ad.creative.image_url || ad.creative.thumbnail_url || null;

              await query(`
                INSERT INTO marketing.fb_creative_assets (
                  tenant_id, creative_id, ad_id,
                  asset_type, title, body, description, caption,
                  call_to_action, link_url, link_destination_display_url, url_tags,
                  image_url, image_hash, image_crops, thumbnail_url, video_id,
                  object_story_spec, object_type, object_story_id, object_url,
                  effective_object_story_id, asset_feed_spec,
                  instagram_permalink_url, instagram_actor_id, instagram_story_id,
                  effective_instagram_story_id, effective_instagram_media_id,
                  product_set_id, template_url, actor_id,
                  degrees_of_freedom_spec, platform_customizations, authorization_category,
                  creative_name
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35)
                ON CONFLICT (tenant_id, creative_id) DO UPDATE SET
                  ad_id = $3,
                  asset_type = $4,
                  title = $5,
                  body = $6,
                  description = $7,
                  caption = $8,
                  call_to_action = $9,
                  link_url = $10,
                  link_destination_display_url = $11,
                  url_tags = $12,
                  image_url = $13,
                  image_hash = $14,
                  image_crops = $15,
                  thumbnail_url = $16,
                  video_id = $17,
                  object_story_spec = $18,
                  object_type = $19,
                  object_story_id = $20,
                  object_url = $21,
                  effective_object_story_id = $22,
                  asset_feed_spec = $23,
                  instagram_permalink_url = $24,
                  instagram_actor_id = $25,
                  instagram_story_id = $26,
                  effective_instagram_story_id = $27,
                  effective_instagram_media_id = $28,
                  product_set_id = $29,
                  template_url = $30,
                  actor_id = $31,
                  degrees_of_freedom_spec = $32,
                  platform_customizations = $33,
                  authorization_category = $34,
                  creative_name = $35,
                  updated_at = NOW()
              `, [
                adSet.tenant_id, ad.creative.id, ad.id,
                isVideo ? 'video' : 'image',
                headline, primaryText, description, caption,
                ctaType, destinationUrl,
                ad.creative.link_destination_display_url || null,
                ad.creative.url_tags || null,
                imageUrl,
                ad.creative.image_hash || null,
                null,
                ad.creative.thumbnail_url || null,
                ad.creative.video_id || null,
                JSON.stringify(ad.creative.object_story_spec || {}),
                ad.creative.object_type || null,
                ad.creative.object_story_id || null,
                ad.creative.object_url || null,
                ad.creative.effective_object_story_id || null,
                JSON.stringify(ad.creative.asset_feed_spec || {}),
                ad.creative.instagram_permalink_url || null,
                ad.creative.instagram_actor_id || null,
                null,
                null,
                ad.creative.effective_instagram_media_id || null,
                ad.creative.product_set_id || null,
                ad.creative.template_url || null,
                ad.creative.actor_id || null,
                null, null,
                ad.creative.authorization_category || null,
                ad.creative.name || null
              ]);
              console.log(`  ✓ Stored creative ${ad.creative.id} for ad ${ad.id}`);
            } catch (creativeError) {
              console.error(`Error storing creative for ad ${ad.id}:`, creativeError);
            }
          }
        }
        
        results.push({ adSetId: adSet.adset_id, adSetName: adSet.adset_name, adsCount: ads.length });
      } catch (adSetError: any) {
        console.error(`Error syncing ads for ad set ${adSet.adset_id}:`, adSetError);
        results.push({ adSetId: adSet.adset_id, adSetName: adSet.adset_name, error: adSetError.message });
      }
    }
    
    console.log(`✅ Test sync completed: ${totalAds} ads synced across ${adSetsResult.rows.length} ad sets`);
    
    res.json({
      success: true,
      totalAds,
      adSetsProcessed: adSetsResult.rows.length,
      results
    });
  } catch (error: any) {
    console.error('Error in test sync:', error);
    res.status(500).json({ error: error.message });
  }
});

// Diagnostic endpoint to test ad sets for ALL campaigns
router.get('/api/facebook/diagnose-adsets', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get all campaigns from the database
    const campaignsResult = await query(`
      SELECT campaign_id, campaign_name, status 
      FROM marketing.fb_campaigns 
      WHERE tenant_id = $1 AND status = 'ACTIVE'
      ORDER BY campaign_name
    `, [tenantId]);

    console.log(`🔍 Diagnosing ad sets for ${campaignsResult.rows.length} campaigns...`);

    const results = [];

    for (const campaign of campaignsResult.rows) {
      try {
        console.log(`📢 Fetching ad sets for campaign ${campaign.campaign_id} (${campaign.campaign_name})...`);
        const adSets = await facebookService.getAdSets(campaign.campaign_id);
        console.log(`📢 Facebook returned ${adSets.length} ad sets for campaign ${campaign.campaign_id}`);
        
        results.push({
          campaign_id: campaign.campaign_id,
          campaign_name: campaign.campaign_name,
          status: campaign.status,
          adsets_from_facebook: adSets.length,
          adsets_details: adSets.map((as: any) => ({
            id: as.id,
            name: as.name,
            status: as.status
          }))
        });
      } catch (error: any) {
        console.error(`❌ Error fetching ad sets for campaign ${campaign.campaign_id}:`, error.message);
        results.push({
          campaign_id: campaign.campaign_id,
          campaign_name: campaign.campaign_name,
          status: campaign.status,
          error: error.message
        });
      }
    }

    // Also get current ad sets count in database
    const dbAdSets = await query(`
      SELECT 
        c.campaign_id,
        c.campaign_name,
        COUNT(a.id) as adset_count
      FROM marketing.fb_campaigns c
      LEFT JOIN marketing.fb_ad_sets a ON c.id = a.fb_campaign_id
      WHERE c.tenant_id = $1 AND c.status = 'ACTIVE'
      GROUP BY c.campaign_id, c.campaign_name
      ORDER BY c.campaign_name
    `, [tenantId]);

    res.json({
      success: true,
      campaigns_checked: results.length,
      facebook_api_results: results,
      database_adset_counts: dbAdSets.rows
    });
  } catch (error: any) {
    console.error('Error diagnosing ad sets:', error);
    res.status(500).json({ error: error.message });
  }
});

// Repair endpoint to sync missing ad sets from Facebook
router.post('/api/facebook/repair-adsets', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    console.log(`🔧 Starting ad set repair for tenant ${tenantId}...`);

    // Get all campaigns with their database IDs
    const campaignsResult = await query(`
      SELECT id, campaign_id, campaign_name, status 
      FROM marketing.fb_campaigns 
      WHERE tenant_id = $1 AND status = 'ACTIVE'
      ORDER BY campaign_name
    `, [tenantId]);

    console.log(`📢 Found ${campaignsResult.rows.length} active campaigns`);

    const results = [];
    let totalAdSetsSynced = 0;
    let totalAdsSynced = 0;

    for (const campaign of campaignsResult.rows) {
      try {
        console.log(`📢 Fetching ad sets for campaign ${campaign.campaign_id} (${campaign.campaign_name})...`);
        const adSets = await facebookService.getAdSets(campaign.campaign_id);
        console.log(`📢 Facebook returned ${adSets.length} ad sets`);

        let campaignAdSetsSynced = 0;
        let campaignAdsSynced = 0;

        for (const adSet of adSets) {
          try {
            // Insert or update ad set
            const adSetResult = await query(`
              INSERT INTO marketing.fb_ad_sets (
                tenant_id, fb_campaign_id, adset_id, adset_name, status,
                effective_status, configured_status,
                daily_budget, lifetime_budget, bid_amount, billing_event,
                optimization_goal, targeting, start_time, end_time,
                promoted_object, attribution_spec, destination_type, pacing_type,
                bid_strategy, budget_remaining, campaign_id, is_autobid,
                lifetime_imps, adset_schedule, bid_adjustments,
                frequency_control_specs, rf_prediction_id,
                time_based_ad_rotation_id_blocks, time_based_ad_rotation_intervals,
                created_time, updated_time, last_synced_at
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, NOW())
              ON CONFLICT (tenant_id, adset_id) DO UPDATE SET
                adset_name = $4, status = $5, effective_status = $6, configured_status = $7,
                daily_budget = $8, lifetime_budget = $9, bid_amount = $10, billing_event = $11,
                optimization_goal = $12, targeting = $13, start_time = $14, end_time = $15,
                promoted_object = $16, attribution_spec = $17, destination_type = $18, pacing_type = $19,
                bid_strategy = $20, budget_remaining = $21, campaign_id = $22, is_autobid = $23,
                lifetime_imps = $24, adset_schedule = $25, bid_adjustments = $26,
                frequency_control_specs = $27, rf_prediction_id = $28,
                time_based_ad_rotation_id_blocks = $29, time_based_ad_rotation_intervals = $30,
                updated_time = $32, last_synced_at = NOW()
              RETURNING id
            `, [
              tenantId, campaign.id, adSet.id, adSet.name, adSet.status,
              adSet.effective_status || null,
              adSet.configured_status || null,
              adSet.daily_budget ? parseFloat(adSet.daily_budget) / 100 : null,
              adSet.lifetime_budget ? parseFloat(adSet.lifetime_budget) / 100 : null,
              adSet.bid_amount ? parseFloat(adSet.bid_amount) / 100 : null,
              adSet.billing_event || null,
              adSet.optimization_goal || null,
              JSON.stringify(adSet.targeting || {}),
              adSet.start_time || null,
              adSet.end_time || null,
              JSON.stringify(adSet.promoted_object || {}),
              JSON.stringify(adSet.attribution_spec || []),
              adSet.destination_type || null,
              JSON.stringify(adSet.pacing_type || []),
              adSet.bid_strategy || null,
              adSet.budget_remaining ? parseFloat(adSet.budget_remaining) / 100 : null,
              adSet.campaign_id || null,
              adSet.is_autobid || null,
              adSet.lifetime_imps ? parseInt(adSet.lifetime_imps) : null,
              JSON.stringify(adSet.adset_schedule || []),
              JSON.stringify(adSet.bid_adjustments || {}),
              JSON.stringify(adSet.frequency_control_specs || []),
              adSet.rf_prediction_id || null,
              JSON.stringify(adSet.time_based_ad_rotation_id_blocks || []),
              JSON.stringify(adSet.time_based_ad_rotation_intervals || []),
              adSet.created_time,
              adSet.updated_time
            ]);
            
            console.log(`  ✓ Synced ad set ${adSet.id} (${adSet.name})`);
            campaignAdSetsSynced++;
            totalAdSetsSynced++;

            const dbAdSetId = adSetResult.rows[0].id;

            // Also sync ads for this ad set
            try {
              const ads = await facebookService.getAds(adSet.id);
              console.log(`    📢 Found ${ads.length} ads for ad set ${adSet.id}`);
              
              for (const ad of ads) {
                try {
                  await query(`
                    INSERT INTO marketing.fb_ads (
                      tenant_id, fb_adset_id, ad_id, ad_name, status,
                      effective_status, configured_status,
                      created_time, updated_time, last_synced_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
                    ON CONFLICT (tenant_id, ad_id) DO UPDATE SET
                      ad_name = $4, status = $5, effective_status = $6, configured_status = $7,
                      updated_time = $9, last_synced_at = NOW()
                  `, [
                    tenantId, dbAdSetId, ad.id, ad.name, ad.status,
                    ad.effective_status || null,
                    ad.configured_status || null,
                    ad.created_time,
                    ad.updated_time
                  ]);
                  campaignAdsSynced++;
                  totalAdsSynced++;
                } catch (adError) {
                  console.error(`    ✗ Error syncing ad ${ad.id}:`, adError);
                }
              }
            } catch (adsError) {
              console.error(`    ✗ Error fetching ads for ad set ${adSet.id}:`, adsError);
            }
          } catch (adSetError: any) {
            console.error(`  ✗ Error syncing ad set ${adSet.id}:`, adSetError.message);
          }
        }

        results.push({
          campaign_id: campaign.campaign_id,
          campaign_name: campaign.campaign_name,
          adsets_synced: campaignAdSetsSynced,
          ads_synced: campaignAdsSynced
        });
      } catch (error: any) {
        console.error(`❌ Error processing campaign ${campaign.campaign_id}:`, error.message);
        results.push({
          campaign_id: campaign.campaign_id,
          campaign_name: campaign.campaign_name,
          error: error.message
        });
      }
    }

    console.log(`✅ Repair complete: ${totalAdSetsSynced} ad sets, ${totalAdsSynced} ads synced`);

    res.json({
      success: true,
      totalAdSetsSynced,
      totalAdsSynced,
      results
    });
  } catch (error: any) {
    console.error('Error repairing ad sets:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test endpoint to diagnose Facebook API response for a specific campaign
router.get('/api/facebook/test-campaign-insights/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    console.log(`🔍 Testing Facebook API for campaign ${campaignId}`);
    
    const insights = await facebookService.getInsights(campaignId, 'last_30d', 'campaign');
    
    if (insights && insights.length > 0) {
      const dates = insights.map((i: any) => i.date_start).sort();
      console.log(`✅ Received ${insights.length} records from ${dates[0]} to ${dates[dates.length - 1]}`);
      
      res.json({
        success: true,
        count: insights.length,
        dateRange: { from: dates[0], to: dates[dates.length - 1] },
        insights: insights
      });
    } else {
      console.log(`❌ No insights returned for campaign ${campaignId}`);
      res.json({
        success: false,
        count: 0,
        message: 'No insights returned from Facebook API'
      });
    }
  } catch (error: any) {
    console.error('Error testing campaign insights:', error);
    res.status(500).json({ error: error.message });
  }
});

// Sync campaigns for an account
router.post('/api/facebook/accounts/:accountId/sync-campaigns', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get the FB account record
    const accountResult = await query(`
      SELECT account_id FROM marketing.fb_ad_accounts
      WHERE id = $1 AND tenant_id = $2
    `, [accountId, tenantId]);

    if (accountResult.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }

    const fbAccountId = `act_${accountResult.rows[0].account_id}`;
    
    // Return immediately and run sync in background
    res.json({ 
      message: 'Campaign sync started in background',
      status: 'syncing'
    });

    // Run sync in background (continues even if user navigates away)
    (async () => {
      try {
        console.log(`📢 Starting background sync for account ${accountId}...`);
        console.log(`📢 Using FB Account ID: ${fbAccountId}`);
        console.log(`📢 Tenant ID: ${tenantId}`);
        
        // Get all campaigns
        const allCampaigns = await facebookService.getCampaigns(fbAccountId);
        console.log(`📢 Retrieved ${allCampaigns.length} total campaigns from Facebook API`);
        
        // Only sync ACTIVE campaigns to avoid rate limits
        const campaigns = allCampaigns.filter((c: any) => c.status === 'ACTIVE');

    console.log(`📢 Syncing ${campaigns.length} ACTIVE campaigns (${allCampaigns.length} total)...`);

    let totalCampaigns = 0, totalAdSets = 0, totalAds = 0;

    // Helper function to add delay between API calls to avoid rate limits
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    for (const campaign of campaigns) {
      // Store campaign
      const campaignResult = await query(`
        INSERT INTO marketing.fb_campaigns (
          tenant_id, fb_account_id, campaign_id, campaign_name,
          objective, status, daily_budget, lifetime_budget,
          start_time, stop_time, created_time, updated_time, last_synced_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
        ON CONFLICT (tenant_id, campaign_id) DO UPDATE SET
          campaign_name = $4,
          objective = $5,
          status = $6,
          daily_budget = $7,
          lifetime_budget = $8,
          start_time = $9,
          stop_time = $10,
          updated_time = $12,
          last_synced_at = NOW()
        RETURNING id
      `, [
        tenantId,
        accountId,
        campaign.id,
        campaign.name,
        campaign.objective,
        campaign.status,
        campaign.daily_budget ? parseFloat(campaign.daily_budget) / 100 : null,
        campaign.lifetime_budget ? parseFloat(campaign.lifetime_budget) / 100 : null,
        campaign.start_time || null,
        campaign.stop_time || null,
        campaign.created_time,
        campaign.updated_time
      ]);
      totalCampaigns++;

      const dbCampaignId = campaignResult.rows[0].id;

      // Sync campaign insights (now returns daily breakdowns)
      try {
        const insights = await facebookService.getInsights(campaign.id, 'last_30d', 'campaign');
        if (insights && insights.length > 0) {
          // Process each daily insight record
          for (const insight of insights) {
            await query(`
              INSERT INTO marketing.fb_insights (
                tenant_id, object_id, object_type, date_start, date_stop,
                impressions, clicks, spend, reach, frequency,
                cpm, cpc, ctr, actions, conversions, cost_per_conversion,
                purchase_roas, inline_link_clicks, unique_clicks, action_values
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
              ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                unique_clicks = $19, action_values = $20, updated_at = NOW()
            `, [
              tenantId, campaign.id, 'campaign',
              insight.date_start || new Date().toISOString().split('T')[0],
              insight.date_stop || new Date().toISOString().split('T')[0],
              parseInt(insight.impressions || '0'),
              parseInt(insight.clicks || '0'),
              parseFloat(insight.spend || '0'),
              parseInt(insight.reach || '0'),
              parseFloat(insight.frequency || '0'),
              parseFloat(insight.cpm || '0'),
              parseFloat(insight.cpc || '0'),
              parseFloat(insight.ctr || '0'),
              JSON.stringify(insight.actions || []),
              parseInt(insight.conversions || '0'),
              parseFloat(insight.cost_per_conversion || '0'),
              parseFloat(insight.purchase_roas || '0'),
              parseInt(insight.inline_link_clicks || '0'),
              parseInt(insight.unique_clicks || '0'),
              JSON.stringify(insight.action_values || [])
            ]);
          }
        }
      } catch (insightError) {
        console.error(`Error syncing insights for campaign ${campaign.id}:`, insightError);
      }

      // Add 200ms delay between campaigns to avoid rate limits
      await delay(200);

      // Fetch and store ad sets for this campaign
      try {
        console.log(`📢 Fetching ad sets for campaign ${campaign.id} (${campaign.name})...`);
        const adSets = await facebookService.getAdSets(campaign.id);
        console.log(`📢 Retrieved ${adSets.length} ad sets for campaign ${campaign.id}`);
        
        for (const adSet of adSets) {
          const adSetResult = await query(`
            INSERT INTO marketing.fb_ad_sets (
              tenant_id, fb_campaign_id, adset_id, adset_name, status,
              effective_status, configured_status,
              daily_budget, lifetime_budget, bid_amount, billing_event,
              optimization_goal, targeting, start_time, end_time,
              promoted_object, attribution_spec, destination_type, pacing_type,
              bid_strategy, budget_remaining, campaign_id, is_autobid,
              lifetime_imps, adset_schedule, bid_adjustments,
              frequency_control_specs, rf_prediction_id,
              time_based_ad_rotation_id_blocks, time_based_ad_rotation_intervals,
              created_time, updated_time, last_synced_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, NOW())
            ON CONFLICT (tenant_id, adset_id) DO UPDATE SET
              adset_name = $4, status = $5, effective_status = $6, configured_status = $7,
              daily_budget = $8, lifetime_budget = $9, bid_amount = $10, billing_event = $11,
              optimization_goal = $12, targeting = $13, start_time = $14, end_time = $15,
              promoted_object = $16, attribution_spec = $17, destination_type = $18, pacing_type = $19,
              bid_strategy = $20, budget_remaining = $21, campaign_id = $22, is_autobid = $23,
              lifetime_imps = $24, adset_schedule = $25, bid_adjustments = $26,
              frequency_control_specs = $27, rf_prediction_id = $28,
              time_based_ad_rotation_id_blocks = $29, time_based_ad_rotation_intervals = $30,
              updated_time = $32, last_synced_at = NOW()
            RETURNING id
          `, [
            tenantId, dbCampaignId, adSet.id, adSet.name, adSet.status,
            adSet.effective_status || null,
            adSet.configured_status || null,
            adSet.daily_budget ? parseFloat(adSet.daily_budget) / 100 : null,
            adSet.lifetime_budget ? parseFloat(adSet.lifetime_budget) / 100 : null,
            adSet.bid_amount ? parseFloat(adSet.bid_amount) / 100 : null,
            adSet.billing_event || null,
            adSet.optimization_goal || null,
            JSON.stringify(adSet.targeting || {}),
            adSet.start_time || null,
            adSet.end_time || null,
            JSON.stringify(adSet.promoted_object || {}),
            JSON.stringify(adSet.attribution_spec || []),
            adSet.destination_type || null,
            JSON.stringify(adSet.pacing_type || []),
            adSet.bid_strategy || null,
            adSet.budget_remaining ? parseFloat(adSet.budget_remaining) / 100 : null,
            adSet.campaign_id || null,
            adSet.is_autobid || null,
            adSet.lifetime_imps ? parseInt(adSet.lifetime_imps) : null,
            JSON.stringify(adSet.adset_schedule || []),
            JSON.stringify(adSet.bid_adjustments || {}),
            JSON.stringify(adSet.frequency_control_specs || []),
            adSet.rf_prediction_id || null,
            JSON.stringify(adSet.time_based_ad_rotation_id_blocks || []),
            JSON.stringify(adSet.time_based_ad_rotation_intervals || []),
            adSet.created_time,
            adSet.updated_time
          ]);
          totalAdSets++;

          const dbAdSetId = adSetResult.rows[0].id;

          // Sync ad set insights (now returns daily breakdowns)
          try {
            const adSetInsights = await facebookService.getInsights(adSet.id, 'last_30d', 'adset');
            if (adSetInsights && adSetInsights.length > 0) {
              // Process each daily insight record
              for (const insight of adSetInsights) {
                await query(`
                  INSERT INTO marketing.fb_insights (
                    tenant_id, object_id, object_type, date_start, date_stop,
                    impressions, clicks, spend, reach, frequency, cpm, cpc, ctr,
                    actions, conversions, cost_per_conversion, purchase_roas,
                    inline_link_clicks, unique_clicks, action_values
                  ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                  ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                    impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                    cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                    cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                    unique_clicks = $19, action_values = $20, updated_at = NOW()
                `, [
                  tenantId, adSet.id, 'adset',
                  insight.date_start || new Date().toISOString().split('T')[0],
                  insight.date_stop || new Date().toISOString().split('T')[0],
                  parseInt(insight.impressions || '0'),
                  parseInt(insight.clicks || '0'),
                  parseFloat(insight.spend || '0'),
                  parseInt(insight.reach || '0'),
                  parseFloat(insight.frequency || '0'),
                  parseFloat(insight.cpm || '0'),
                  parseFloat(insight.cpc || '0'),
                  parseFloat(insight.ctr || '0'),
                  JSON.stringify(insight.actions || []),
                  parseInt(insight.conversions || '0'),
                  parseFloat(insight.cost_per_conversion || '0'),
                  parseFloat(insight.purchase_roas || '0'),
                  parseInt(insight.inline_link_clicks || '0'),
                  parseInt(insight.unique_clicks || '0'),
                  JSON.stringify(insight.action_values || [])
                ]);
              }
            }
          } catch (adSetInsightError) {
            console.error(`Error syncing ad set insights for ${adSet.id}:`, adSetInsightError);
          }

          // Add 100ms delay between ad sets to avoid rate limits
          await delay(100);

          // Fetch and store ads for this ad set
          try {
            const ads = await facebookService.getAds(adSet.id);
            console.log(`📢 Ad Set ${adSet.name} (${adSet.id}) has ${ads.length} ads`);
            
            for (const ad of ads) {
              console.log(`📢 Processing ad ${ad.name} (${ad.id}), has creative:`, !!ad.creative);
              if (ad.creative) {
                console.log(`  Creative ID: ${ad.creative.id}, type: ${ad.creative.video_id ? 'video' : ad.creative.image_url ? 'image' : 'other'}`);
              }
              
              await query(`
                INSERT INTO marketing.fb_ads (
                  tenant_id, fb_adset_id, ad_id, ad_name, status,
                  effective_status, configured_status, campaign_id,
                  bid_amount, bid_type, conversion_specs, tracking_specs,
                  ad_review_feedback, adlabels, recommendations,
                  source_ad_id, issues_info,
                  preview_link, created_time, updated_time, last_synced_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, NOW())
                ON CONFLICT (tenant_id, ad_id) DO UPDATE SET
                  ad_name = $4, status = $5, effective_status = $6, configured_status = $7,
                  campaign_id = $8, bid_amount = $9, bid_type = $10, conversion_specs = $11,
                  tracking_specs = $12, ad_review_feedback = $13, adlabels = $14,
                  recommendations = $15, source_ad_id = $16, issues_info = $17,
                  preview_link = $18, updated_time = $20, last_synced_at = NOW()
              `, [
                tenantId, dbAdSetId, ad.id, ad.name, ad.status,
                ad.effective_status || null,
                ad.configured_status || null,
                ad.campaign_id || null,
                ad.bid_amount ? parseFloat(ad.bid_amount) / 100 : null,
                ad.bid_type || null,
                JSON.stringify(ad.conversion_specs || []),
                JSON.stringify(ad.tracking_specs || []),
                JSON.stringify(ad.ad_review_feedback || {}),
                JSON.stringify(ad.adlabels || []),
                JSON.stringify(ad.recommendations || []),
                ad.source_ad_id || null,
                JSON.stringify(ad.issues_info || []),
                ad.preview_shareable_link || null,
                ad.created_time,
                ad.updated_time
              ]);
              totalAds++;

              // Store creative assets if available
              if (ad.creative) {
                try {
                  let primaryText = null;
                  let headline = null;
                  let description = null;
                  let caption = null;
                  let ctaType = null;
                  let destinationUrl = null;
                  
                  // Extract fields from object_story_spec if available
                  const storySpec = ad.creative.object_story_spec || {};
                  const linkData = storySpec.link_data || {};
                  const videoData = storySpec.video_data || {};
                  const isVideo = !!ad.creative.video_id;
                  
                  // If object_story_spec is empty but we have effective_object_story_id,
                  // fetch the post data directly (this happens when ads use existing posts)
                  if (!linkData.message && !videoData.message && ad.creative.effective_object_story_id) {
                    console.log(`📞 Fetching post data for ${ad.creative.effective_object_story_id}`);
                    const postData = await facebookService.getPostData(ad.creative.effective_object_story_id);
                    
                    if (postData) {
                      console.log(`  ✓ Got post data:`, { message: postData.message?.substring(0, 30), name: postData.name?.substring(0, 30) });
                      primaryText = postData.message || null;
                      headline = postData.name || null;
                      description = postData.description || null;
                      caption = postData.caption || null;
                      destinationUrl = postData.link || null;
                    }
                  }
                  
                  // Fall back to embedded fields or object_story_spec if available
                  primaryText = primaryText || linkData.message || videoData.message || ad.creative.body || null;
                  headline = headline || linkData.name || videoData.title || ad.creative.title || null;
                  description = description || linkData.description || videoData.link_description || null;
                  caption = caption || linkData.caption || null;
                  ctaType = ctaType || linkData.call_to_action?.type || videoData.call_to_action?.type || ad.creative.call_to_action_type || null;
                  destinationUrl = destinationUrl || linkData.link || videoData.call_to_action?.value?.link || ad.creative.link_url || null;

                  await query(`
                    INSERT INTO marketing.fb_creative_assets (
                      tenant_id, creative_id, ad_id,
                      asset_type, title, body, description, caption,
                      call_to_action, link_url, link_destination_display_url, url_tags,
                      image_url, image_hash, image_crops, thumbnail_url, video_id,
                      object_story_spec, object_type, object_story_id, object_url,
                      effective_object_story_id, asset_feed_spec,
                      instagram_permalink_url, instagram_actor_id, instagram_story_id,
                      effective_instagram_story_id, effective_instagram_media_id,
                      product_set_id, template_url, actor_id,
                      degrees_of_freedom_spec, platform_customizations, authorization_category,
                      creative_name
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35)
                    ON CONFLICT (tenant_id, creative_id) DO UPDATE SET
                      ad_id = $3,
                      asset_type = $4,
                      title = $5,
                      body = $6,
                      description = $7,
                      caption = $8,
                      call_to_action = $9,
                      link_url = $10,
                      link_destination_display_url = $11,
                      url_tags = $12,
                      image_url = $13,
                      image_hash = $14,
                      image_crops = $15,
                      thumbnail_url = $16,
                      video_id = $17,
                      object_story_spec = $18,
                      object_type = $19,
                      object_story_id = $20,
                      object_url = $21,
                      effective_object_story_id = $22,
                      asset_feed_spec = $23,
                      instagram_permalink_url = $24,
                      instagram_actor_id = $25,
                      instagram_story_id = $26,
                      effective_instagram_story_id = $27,
                      effective_instagram_media_id = $28,
                      product_set_id = $29,
                      template_url = $30,
                      actor_id = $31,
                      degrees_of_freedom_spec = $32,
                      platform_customizations = $33,
                      authorization_category = $34,
                      creative_name = $35,
                      updated_at = NOW()
                  `, [
                    tenantId,
                    ad.creative.id,
                    ad.id,
                    isVideo ? 'video' : ad.creative.image_url ? 'image' : 'other',
                    headline,
                    primaryText,
                    description,
                    caption,
                    ctaType,
                    destinationUrl,
                    ad.creative.link_destination_display_url || null,
                    ad.creative.url_tags || null,
                    ad.creative.image_url || null,
                    ad.creative.image_hash || null,
                    JSON.stringify(ad.creative.image_crops || {}),
                    ad.creative.thumbnail_url || null,
                    ad.creative.video_id || null,
                    JSON.stringify(storySpec),
                    ad.creative.object_type || null,
                    ad.creative.object_story_id || null,
                    ad.creative.object_url || null,
                    ad.creative.effective_object_story_id || null,
                    JSON.stringify(ad.creative.asset_feed_spec || {}),
                    ad.creative.instagram_permalink_url || null,
                    ad.creative.instagram_actor_id || null,
                    ad.creative.instagram_story_id || null,
                    ad.creative.effective_instagram_story_id || null,
                    ad.creative.effective_instagram_media_id || null,
                    ad.creative.product_set_id || null,
                    ad.creative.template_url || null,
                    ad.creative.actor_id || null,
                    JSON.stringify(ad.creative.degrees_of_freedom_spec || {}),
                    JSON.stringify(ad.creative.platform_customizations || {}),
                    ad.creative.authorization_category || null,
                    ad.creative.name || null
                  ]);
                  
                  console.log(`  ✓ Stored creative: headline="${headline?.substring(0, 30)}", primaryText="${primaryText?.substring(0, 30)}", description="${description?.substring(0, 30)}"`);
                  
                  // Store creative variations if asset_feed_spec exists
                  const assetFeedSpec = ad.creative.asset_feed_spec || {};
                  if (assetFeedSpec.titles || assetFeedSpec.bodies || assetFeedSpec.descriptions || assetFeedSpec.images || assetFeedSpec.videos) {
                    console.log(`  📊 Processing ${Object.keys(assetFeedSpec).length} variation types`);
                    
                    // Store title variations
                    if (assetFeedSpec.titles && Array.isArray(assetFeedSpec.titles)) {
                      for (let i = 0; i < assetFeedSpec.titles.length; i++) {
                        const titleVar = assetFeedSpec.titles[i];
                        await query(`
                          INSERT INTO marketing.fb_creative_variations (
                            tenant_id, creative_id, ad_id, variation_type, variation_text, variation_index
                          ) VALUES ($1, $2, $3, 'title', $4, $5)
                          ON CONFLICT (tenant_id, creative_id, variation_type, variation_index) DO UPDATE SET
                            variation_text = $4, updated_at = NOW()
                        `, [tenantId, ad.creative.id, ad.id, titleVar.text || titleVar, i]);
                      }
                      console.log(`    ✓ Stored ${assetFeedSpec.titles.length} title variations`);
                    }
                    
                    // Store body variations
                    if (assetFeedSpec.bodies && Array.isArray(assetFeedSpec.bodies)) {
                      for (let i = 0; i < assetFeedSpec.bodies.length; i++) {
                        const bodyVar = assetFeedSpec.bodies[i];
                        await query(`
                          INSERT INTO marketing.fb_creative_variations (
                            tenant_id, creative_id, ad_id, variation_type, variation_text, variation_index
                          ) VALUES ($1, $2, $3, 'body', $4, $5)
                          ON CONFLICT (tenant_id, creative_id, variation_type, variation_index) DO UPDATE SET
                            variation_text = $4, updated_at = NOW()
                        `, [tenantId, ad.creative.id, ad.id, bodyVar.text || bodyVar, i]);
                      }
                      console.log(`    ✓ Stored ${assetFeedSpec.bodies.length} body variations`);
                    }
                    
                    // Store description variations
                    if (assetFeedSpec.descriptions && Array.isArray(assetFeedSpec.descriptions)) {
                      for (let i = 0; i < assetFeedSpec.descriptions.length; i++) {
                        const descVar = assetFeedSpec.descriptions[i];
                        await query(`
                          INSERT INTO marketing.fb_creative_variations (
                            tenant_id, creative_id, ad_id, variation_type, variation_text, variation_index
                          ) VALUES ($1, $2, $3, 'description', $4, $5)
                          ON CONFLICT (tenant_id, creative_id, variation_type, variation_index) DO UPDATE SET
                            variation_text = $4, updated_at = NOW()
                        `, [tenantId, ad.creative.id, ad.id, descVar.text || descVar, i]);
                      }
                      console.log(`    ✓ Stored ${assetFeedSpec.descriptions.length} description variations`);
                    }
                    
                    // Store image variations
                    if (assetFeedSpec.images && Array.isArray(assetFeedSpec.images)) {
                      for (let i = 0; i < assetFeedSpec.images.length; i++) {
                        const imgVar = assetFeedSpec.images[i];
                        await query(`
                          INSERT INTO marketing.fb_creative_variations (
                            tenant_id, creative_id, ad_id, variation_type, variation_hash, variation_url, variation_index
                          ) VALUES ($1, $2, $3, 'image', $4, $5, $6)
                          ON CONFLICT (tenant_id, creative_id, variation_type, variation_index) DO UPDATE SET
                            variation_hash = $4, variation_url = $5, updated_at = NOW()
                        `, [tenantId, ad.creative.id, ad.id, imgVar.hash || null, imgVar.url || null, i]);
                      }
                      console.log(`    ✓ Stored ${assetFeedSpec.images.length} image variations`);
                    }
                  }
                } catch (creativeError) {
                  console.error(`Error storing creative for ad ${ad.id}:`, creativeError);
                }
              }

              // Sync ad insights (now returns daily breakdowns)
              try {
                const adInsights = await facebookService.getInsights(ad.id, 'last_30d', 'ad');
                if (adInsights && adInsights.length > 0) {
                  // Process each daily insight record
                  for (const insight of adInsights) {
                    await query(`
                      INSERT INTO marketing.fb_insights (
                        tenant_id, object_id, object_type, date_start, date_stop,
                        impressions, clicks, spend, reach, frequency, cpm, cpc, ctr,
                        actions, conversions, cost_per_conversion, purchase_roas,
                        inline_link_clicks, unique_clicks, action_values
                      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                      ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                        impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                        cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                        cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                        unique_clicks = $19, action_values = $20, updated_at = NOW()
                    `, [
                      tenantId, ad.id, 'ad',
                      insight.date_start || new Date().toISOString().split('T')[0],
                      insight.date_stop || new Date().toISOString().split('T')[0],
                      parseInt(insight.impressions || '0'),
                      parseInt(insight.clicks || '0'),
                      parseFloat(insight.spend || '0'),
                      parseInt(insight.reach || '0'),
                      parseFloat(insight.frequency || '0'),
                      parseFloat(insight.cpm || '0'),
                      parseFloat(insight.cpc || '0'),
                      parseFloat(insight.ctr || '0'),
                      JSON.stringify(insight.actions || []),
                      parseInt(insight.conversions || '0'),
                      parseFloat(insight.cost_per_conversion || '0'),
                      parseFloat(insight.purchase_roas || '0'),
                      parseInt(insight.inline_link_clicks || '0'),
                      parseInt(insight.unique_clicks || '0'),
                      JSON.stringify(insight.action_values || [])
                    ]);
                  }
                }
              } catch (adInsightError) {
                console.error(`Error syncing ad insights for ${ad.id}:`, adInsightError);
              }
            }
          } catch (adsError) {
            console.error(`Error fetching ads for ad set ${adSet.id}:`, adsError);
          }
        }
      } catch (adSetsError: any) {
        console.error(`❌ Error fetching ad sets for campaign ${campaign.id}:`, adSetsError.message || adSetsError);
        console.error(`  Full error:`, JSON.stringify(adSetsError, null, 2));
      }
    }

    console.log(`Sync complete: ${totalCampaigns} campaigns, ${totalAdSets} ad sets, ${totalAds} ads`);

    // Compute aggregated metrics for all campaigns, ad sets, and ads
    console.log('📊 Computing aggregated metrics...');
    try {
      const campaignsToAggregate = await query(`
        SELECT campaign_id, status, objective FROM marketing.fb_campaigns
        WHERE fb_account_id = $1 AND tenant_id = $2
      `, [accountId, tenantId]);

      console.log(`Found ${campaignsToAggregate.rows.length} campaigns to aggregate`);

      for (const campaign of campaignsToAggregate.rows) {
        try {
          console.log(`Computing metrics for campaign ${campaign.campaign_id}...`);
          await facebookAggregationService.computeAndStoreAllWindows(
            tenantId,
            campaign.campaign_id,
            'campaign',
            campaign.status,
            campaign.objective
          );
          console.log(`✓ Campaign ${campaign.campaign_id} aggregated`);
        } catch (aggError: any) {
          console.error(`✗ Error computing aggregated metrics for campaign ${campaign.campaign_id}:`, aggError.message);
        }
      }

      const adSetsToAggregate = await query(`
        SELECT adset_id, status FROM marketing.fb_ad_sets
        WHERE fb_campaign_id IN (
          SELECT id FROM marketing.fb_campaigns WHERE fb_account_id = $1 AND tenant_id = $2
        )
      `, [accountId, tenantId]);

      console.log(`Found ${adSetsToAggregate.rows.length} ad sets to aggregate`);

      for (const adSet of adSetsToAggregate.rows) {
        try {
          await facebookAggregationService.computeAndStoreAllWindows(
            tenantId,
            adSet.adset_id,
            'adset',
            adSet.status
          );
        } catch (aggError: any) {
          console.error(`✗ Error computing aggregated metrics for ad set ${adSet.adset_id}:`, aggError.message);
        }
      }

      const adsToAggregate = await query(`
        SELECT ad_id, status FROM marketing.fb_ads
        WHERE fb_adset_id IN (
          SELECT id FROM marketing.fb_ad_sets 
          WHERE fb_campaign_id IN (
            SELECT id FROM marketing.fb_campaigns WHERE fb_account_id = $1 AND tenant_id = $2
          )
        )
      `, [accountId, tenantId]);

      console.log(`Found ${adsToAggregate.rows.length} ads to aggregate`);

      for (const ad of adsToAggregate.rows) {
        try {
          await facebookAggregationService.computeAndStoreAllWindows(
            tenantId,
            ad.ad_id,
            'ad',
            ad.status
          );
        } catch (aggError: any) {
          console.error(`✗ Error computing aggregated metrics for ad ${ad.ad_id}:`, aggError.message);
        }
      }

        console.log('✅ Aggregated metrics computation completed');
      } catch (aggError: any) {
        console.error('❌ Fatal error during aggregation:', aggError.message);
        console.error(aggError.stack);
      }

      console.log(`✅ Background sync complete for account ${accountId}: ${totalCampaigns} campaigns, ${totalAdSets} ad sets, ${totalAds} ads`);
    } catch (bgError: any) {
      console.error(`❌ Background sync failed for account ${accountId}:`, bgError);
    } finally {
      // Always update the account's last_synced_at timestamp, even if sync partially failed
      try {
        await query(`
          UPDATE marketing.fb_ad_accounts
          SET last_synced_at = NOW(), updated_at = NOW()
          WHERE id = $1 AND tenant_id = $2
        `, [accountId, tenantId]);
        console.log(`✓ Account sync timestamp updated`);
      } catch (updateError) {
        console.error('Error updating account sync timestamp:', updateError);
      }
    }
  })(); // Execute background async function immediately
    
  } catch (error: any) {
    console.error('Error starting campaign sync:', error);
    res.status(500).json({ error: error.message });
  }
});

// Sync a single campaign (to avoid rate limits)
router.post('/api/facebook/campaigns/:dbCampaignId/sync', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { dbCampaignId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get the campaign from database to find its campaign_id
    const campaignResult = await query(`
      SELECT campaign_id, fb_account_id FROM marketing.fb_campaigns
      WHERE id = $1 AND tenant_id = $2
    `, [dbCampaignId, tenantId]);

    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    const { campaign_id: fbCampaignId } = campaignResult.rows[0];
    
    let totalAdSets = 0, totalAds = 0;
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    console.log(`📢 Syncing single campaign ${fbCampaignId}...`);

    // Fetch and store ad sets for this campaign
    try {
      const adSets = await facebookService.getAdSets(fbCampaignId);
      
      for (const adSet of adSets) {
        const adSetResult = await query(`
          INSERT INTO marketing.fb_ad_sets (
            tenant_id, fb_campaign_id, adset_id, adset_name, status,
            effective_status, configured_status,
            daily_budget, lifetime_budget, bid_amount, billing_event,
            optimization_goal, targeting, start_time, end_time,
            promoted_object, attribution_spec, destination_type, pacing_type,
            bid_strategy, budget_remaining, campaign_id, is_autobid,
            lifetime_imps, adset_schedule, bid_adjustments,
            frequency_control_specs, rf_prediction_id,
            time_based_ad_rotation_id_blocks, time_based_ad_rotation_intervals,
            created_time, updated_time, last_synced_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, NOW())
          ON CONFLICT (tenant_id, adset_id) DO UPDATE SET
            adset_name = $4, status = $5, effective_status = $6, configured_status = $7,
            daily_budget = $8, lifetime_budget = $9, bid_amount = $10, billing_event = $11,
            optimization_goal = $12, targeting = $13, start_time = $14, end_time = $15,
            promoted_object = $16, attribution_spec = $17, destination_type = $18, pacing_type = $19,
            bid_strategy = $20, budget_remaining = $21, campaign_id = $22, is_autobid = $23,
            lifetime_imps = $24, adset_schedule = $25, bid_adjustments = $26,
            frequency_control_specs = $27, rf_prediction_id = $28,
            time_based_ad_rotation_id_blocks = $29, time_based_ad_rotation_intervals = $30,
            updated_time = $31, last_synced_at = NOW()
          RETURNING id
        `, [
          tenantId, dbCampaignId, adSet.id, adSet.name, adSet.status,
          adSet.effective_status || null,
          adSet.configured_status || null,
          adSet.daily_budget ? parseFloat(adSet.daily_budget) / 100 : null,
          adSet.lifetime_budget ? parseFloat(adSet.lifetime_budget) / 100 : null,
          adSet.bid_amount ? parseFloat(adSet.bid_amount) / 100 : null,
          adSet.billing_event || null,
          adSet.optimization_goal || null,
          JSON.stringify(adSet.targeting || {}),
          adSet.start_time || null,
          adSet.end_time || null,
          JSON.stringify(adSet.promoted_object || {}),
          JSON.stringify(adSet.attribution_spec || []),
          adSet.destination_type || null,
          JSON.stringify(adSet.pacing_type || []),
          adSet.bid_strategy || null,
          adSet.budget_remaining ? parseFloat(adSet.budget_remaining) / 100 : null,
          adSet.campaign_id || null,
          adSet.is_autobid || null,
          adSet.lifetime_imps ? parseInt(adSet.lifetime_imps) : null,
          JSON.stringify(adSet.adset_schedule || []),
          JSON.stringify(adSet.bid_adjustments || {}),
          JSON.stringify(adSet.frequency_control_specs || []),
          adSet.rf_prediction_id || null,
          JSON.stringify(adSet.time_based_ad_rotation_id_blocks || []),
          JSON.stringify(adSet.time_based_ad_rotation_intervals || []),
          adSet.created_time,
          adSet.updated_time
        ]);
        totalAdSets++;

        const dbAdSetId = adSetResult.rows[0].id;

        // Sync ad set insights
        try {
          const adSetInsights = await facebookService.getInsights(adSet.id, 'last_30d', 'adset');
          if (adSetInsights && adSetInsights.length > 0) {
            const insight = adSetInsights[0];
            await query(`
              INSERT INTO marketing.fb_insights (
                tenant_id, object_id, object_type, date_start, date_stop,
                impressions, clicks, spend, reach, frequency,
                cpm, cpc, ctr, actions, conversions, cost_per_conversion,
                purchase_roas, inline_link_clicks, unique_clicks, action_values
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
              ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                unique_clicks = $19, action_values = $20, updated_at = NOW()
            `, [
              tenantId, adSet.id, 'adset',
              insight.date_start || new Date().toISOString().split('T')[0],
              insight.date_stop || new Date().toISOString().split('T')[0],
              parseInt(insight.impressions || '0'),
              parseInt(insight.clicks || '0'),
              parseFloat(insight.spend || '0'),
              parseInt(insight.reach || '0'),
              parseFloat(insight.frequency || '0'),
              parseFloat(insight.cpm || '0'),
              parseFloat(insight.cpc || '0'),
              parseFloat(insight.ctr || '0'),
              JSON.stringify(insight.actions || []),
              parseInt(insight.conversions || '0'),
              parseFloat(insight.cost_per_conversion || '0'),
              parseFloat(insight.purchase_roas || '0'),
              parseInt(insight.inline_link_clicks || '0'),
              parseInt(insight.unique_clicks || '0'),
              JSON.stringify(insight.action_values || [])
            ]);
          }
        } catch (adSetInsightError) {
          console.error(`Error syncing ad set insights for ${adSet.id}:`, adSetInsightError);
        }

        await delay(100);

        // Fetch and store ads for this ad set
        try {
          const ads = await facebookService.getAds(adSet.id);
          
          for (const ad of ads) {
            await query(`
              INSERT INTO marketing.fb_ads (
                tenant_id, fb_adset_id, ad_id, ad_name, status,
                effective_status, configured_status, campaign_id,
                bid_amount, bid_type, conversion_specs, tracking_specs,
                ad_review_feedback, adlabels, recommendations,
                source_ad_id, issues_info,
                creative_id, creative_title, creative_body, image_url,
                preview_link, created_time, updated_time, last_synced_at
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, NOW())
              ON CONFLICT (tenant_id, ad_id) DO UPDATE SET
                ad_name = $4, status = $5, effective_status = $6, configured_status = $7,
                campaign_id = $8, bid_amount = $9, bid_type = $10, conversion_specs = $11,
                tracking_specs = $12, ad_review_feedback = $13, adlabels = $14,
                recommendations = $15, source_ad_id = $16, issues_info = $17,
                creative_id = $18, creative_title = $19, creative_body = $20, image_url = $21,
                preview_link = $22, updated_time = $24, last_synced_at = NOW()
            `, [
              tenantId, dbAdSetId, ad.id, ad.name, ad.status,
              ad.effective_status || null,
              ad.configured_status || null,
              ad.campaign_id || null,
              ad.bid_amount ? parseFloat(ad.bid_amount) / 100 : null,
              ad.bid_type || null,
              JSON.stringify(ad.conversion_specs || []),
              JSON.stringify(ad.tracking_specs || []),
              JSON.stringify(ad.ad_review_feedback || {}),
              JSON.stringify(ad.adlabels || []),
              JSON.stringify(ad.recommendations || []),
              ad.source_ad_id || null,
              JSON.stringify(ad.issues_info || []),
              ad.creative?.id || null,
              ad.creative?.title || null,
              ad.creative?.body || null,
              ad.creative?.image_url || null,
              ad.preview_shareable_link || null,
              ad.created_time,
              ad.updated_time
            ]);
            totalAds++;

            // Sync ad insights
            try {
              const adInsights = await facebookService.getInsights(ad.id, 'last_30d', 'ad');
              if (adInsights && adInsights.length > 0) {
                const insight = adInsights[0];
                await query(`
                  INSERT INTO marketing.fb_insights (
                    tenant_id, object_id, object_type, date_start, date_stop,
                    impressions, clicks, spend, reach, frequency,
                    cpm, cpc, ctr, actions, conversions, cost_per_conversion,
                    purchase_roas, inline_link_clicks, unique_clicks, action_values
                  ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                  ON CONFLICT (tenant_id, object_id, object_type, date_start) DO UPDATE SET
                    impressions = $6, clicks = $7, spend = $8, reach = $9, frequency = $10,
                    cpm = $11, cpc = $12, ctr = $13, actions = $14, conversions = $15,
                    cost_per_conversion = $16, purchase_roas = $17, inline_link_clicks = $18,
                    unique_clicks = $19, action_values = $20, updated_at = NOW()
                `, [
                  tenantId, ad.id, 'ad',
                  insight.date_start || new Date().toISOString().split('T')[0],
                  insight.date_stop || new Date().toISOString().split('T')[0],
                  parseInt(insight.impressions || '0'),
                  parseInt(insight.clicks || '0'),
                  parseFloat(insight.spend || '0'),
                  parseInt(insight.reach || '0'),
                  parseFloat(insight.frequency || '0'),
                  parseFloat(insight.cpm || '0'),
                  parseFloat(insight.cpc || '0'),
                  parseFloat(insight.ctr || '0'),
                  JSON.stringify(insight.actions || []),
                  parseInt(insight.conversions || '0'),
                  parseFloat(insight.cost_per_conversion || '0'),
                  parseFloat(insight.purchase_roas || '0'),
                  parseInt(insight.inline_link_clicks || '0'),
                  parseInt(insight.unique_clicks || '0'),
                  JSON.stringify(insight.action_values || [])
                ]);
              }
            } catch (adInsightError) {
              console.error(`Error syncing ad insights for ${ad.id}:`, adInsightError);
            }
          }
        } catch (adsError) {
          console.error(`Error fetching ads for ad set ${adSet.id}:`, adsError);
        }
      }
    } catch (adSetsError) {
      console.error(`Error fetching ad sets for campaign ${fbCampaignId}:`, adSetsError);
      throw adSetsError;
    }

    console.log(`✅ Synced campaign: ${totalAdSets} ad sets, ${totalAds} ads`);

    res.json({ 
      success: true, 
      adSets: totalAdSets, 
      ads: totalAds 
    });
  } catch (error: any) {
    console.error('Error syncing campaign:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get ad sets for a campaign
router.get('/api/facebook/campaigns/:campaignId/adsets', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { campaignId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT a.*,
        (SELECT json_agg(i.*) 
         FROM marketing.fb_insights i 
         WHERE i.object_id = a.adset_id 
           AND i.object_type = 'adset'
           AND i.date_start >= CURRENT_DATE - INTERVAL '30 days'
        ) as insights,
        (SELECT json_agg(ag.*)
         FROM marketing.fb_aggregated_metrics ag
         WHERE ag.object_id = a.adset_id 
           AND ag.object_type = 'adset'
        ) as aggregated_metrics
      FROM marketing.fb_ad_sets a
      WHERE a.fb_campaign_id = $1 AND a.tenant_id = $2
      ORDER BY a.created_time DESC
    `, [campaignId, tenantId]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching ad sets:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get ads for an ad set
router.get('/api/facebook/adsets/:adsetId/ads', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { adsetId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT a.*,
        (SELECT json_agg(i.*) 
         FROM marketing.fb_insights i 
         WHERE i.object_id = a.ad_id 
           AND i.object_type = 'ad'
           AND i.date_start >= CURRENT_DATE - INTERVAL '30 days'
        ) as insights,
        (SELECT json_agg(ag.*)
         FROM marketing.fb_aggregated_metrics ag
         WHERE ag.object_id = a.ad_id 
           AND ag.object_type = 'ad'
        ) as aggregated_metrics
      FROM marketing.fb_ads a
      WHERE a.fb_adset_id = $1 AND a.tenant_id = $2
      ORDER BY a.created_time DESC
    `, [adsetId, tenantId]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching ads:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get Ad Preview iframe from Facebook (NUCLEAR OPTION - use Facebook's rendered ad preview)
router.get('/api/facebook/ads/:adId/preview', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { adId } = req.params;
    const format = req.query.format || 'DESKTOP_FEED_STANDARD';

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
    if (!accessToken) {
      return res.status(500).json({ error: 'Facebook access token not configured' });
    }

    console.log(`🎬 Fetching ad preview iframe for ad ${adId}, format: ${format}`);

    // Fetch ad preview from Facebook
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${adId}/previews?ad_format=${format}&access_token=${accessToken}`
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.text();
      console.error(`❌ Facebook Ad Preview API error: ${error}`);
      return res.status(fbResponse.status).json({ error: 'Failed to fetch ad preview from Facebook' });
    }

    const previewData = await fbResponse.json();
    console.log(`✅ Got ad preview iframe from Facebook`);

    res.json(previewData);
  } catch (error: any) {
    console.error('Error fetching ad preview:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get creative assets for an ad
router.get('/api/facebook/ads/:adId/creative', async (req, res) => {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║ 📸 CREATIVE ENDPOINT HIT!');
  console.log('║ Ad ID:', req.params.adId);
  console.log('║ Has Session:', !!req.session);
  console.log('║ Tenant ID:', req.session?.userId);
  console.log('╚════════════════════════════════════════════════════════════════╝');
  
  try {
    const tenantId = req.session?.userId;
    const { adId } = req.params;

    if (!tenantId) {
      console.log('❌ No tenantId in session - returning 401');
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT creative_id, ad_id, asset_type, title, body, description, caption,
             call_to_action, link_url, link_destination_display_url, url_tags,
             image_url, image_hash, image_crops, thumbnail_url, video_id,
             object_type, object_story_id, object_url,
             effective_object_story_id, instagram_permalink_url,
             instagram_actor_id, instagram_story_id, 
             effective_instagram_story_id, effective_instagram_media_id,
             product_set_id, template_url, actor_id,
             authorization_category, creative_name
      FROM marketing.fb_creative_assets
      WHERE ad_id = $1 AND tenant_id = $2
    `, [adId, tenantId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Creative not found' });
    }

    const creative = result.rows[0];

    console.log(`📸 Fetching creative for ad ${adId}:`, {
      creative_id: creative.creative_id,
      image_hash: creative.image_hash,
      has_image_url: !!creative.image_url,
      image_url_preview: creative.image_url?.substring(0, 100)
    });

    // If we have a creative_id but image appears to be low-res, fetch full resolution from Facebook
    const isLowRes = creative.image_url && (creative.image_url.includes('_s.') || creative.image_url.includes('_p64'));
    if (creative.creative_id && (!creative.image_url || isLowRes)) {
      console.log(`🔍 Attempting to fetch full resolution image for creative: ${creative.creative_id}`);
      try {
        const accessToken = process.env.FACEBOOK_ACCESS_TOKEN;
        
        if (!accessToken) {
          console.log(`⚠️ No Facebook access token configured`);
        } else {
          console.log(`🌐 Calling Facebook API for creative ${creative.creative_id} - fetching object_story_spec`);
          
          // Fetch the creative with object_story_spec to get image hashes from child_attachments
          const fbResponse = await fetch(
            `https://graph.facebook.com/v21.0/${creative.creative_id}?access_token=${accessToken}&fields=id,object_story_spec,effective_object_story_id`
          );

          console.log(`📡 Facebook API response status: ${fbResponse.status}`);

          if (fbResponse.ok) {
            const creativeData = await fbResponse.json();
            console.log(`✅ Got creative data with object_story_spec`);
            
            // Extract image hash from object_story_spec -> link_data -> child_attachments
            let imageHash = null;
            
            if (creativeData.object_story_spec?.link_data?.child_attachments) {
              const childAttachments = creativeData.object_story_spec.link_data.child_attachments;
              if (childAttachments.length > 0 && childAttachments[0].image_hash) {
                imageHash = childAttachments[0].image_hash;
                console.log(`🔑 Found image_hash from child_attachments[0]: ${imageHash}`);
              }
            }
            
            // Also try the main link_data image_hash
            if (!imageHash && creativeData.object_story_spec?.link_data?.image_hash) {
              imageHash = creativeData.object_story_spec.link_data.image_hash;
              console.log(`🔑 Found image_hash from link_data: ${imageHash}`);
            }
            
            if (imageHash) {
              // Build full resolution image URL from hash
              // Format: https://scontent.xx.fbcdn.net/v/...
              // We'll use a different approach - fetch from the ad account's adimages
              const adAccountId = 'act_211632301838849'; // TODO: get from database
              
              try {
                const imageResponse = await fetch(
                  `https://graph.facebook.com/v21.0/${adAccountId}/adimages?hashes=["${imageHash}"]&access_token=${accessToken}&fields=url,url_128,width,height`
                );
                
                if (imageResponse.ok) {
                  const imageData = await imageResponse.json();
                  if (imageData.data && imageData.data.length > 0) {
                    creative.full_image_url = imageData.data[0].url;
                    console.log(`💾 Set full_image_url from adimages API: ${creative.full_image_url?.substring(0, 100)}`);
                  }
                }
              } catch (imageErr) {
                console.log(`⚠️ Failed to fetch from adimages, building direct URL`);
              }
              
              // Fallback: build URL pattern manually if adimages failed
              if (!creative.full_image_url) {
                creative.full_image_url = `https://scontent.xx.fbcdn.net/v/t45.1600-4/${imageHash}_n.png`;
                console.log(`💾 Set full_image_url from pattern: ${creative.full_image_url?.substring(0, 100)}`);
              }
            } else {
              console.log(`⚠️ No image_hash found in object_story_spec`);
            }
          } else {
            const error = await fbResponse.text();
            console.error(`❌ Facebook API error: ${error}`);
          }
        }
      } catch (fbError) {
        console.error('❌ Error fetching full resolution image from Facebook:', fbError);
        // Continue with existing image_url
      }
    } else {
      console.log(`ℹ️ Skipping full resolution fetch - creative_id: ${creative.creative_id}, has_image_url: ${!!creative.image_url}, is_low_res: ${isLowRes}`);
    }

    // If still no full_image_url, use thumbnail_url as fallback
    if (!creative.full_image_url && creative.thumbnail_url) {
      creative.full_image_url = creative.thumbnail_url;
      console.log(`💾 Using thumbnail_url as fallback for full_image_url`);
    }

    res.json(creative);
  } catch (error: any) {
    console.error('Error fetching creative assets:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get creative variations for an ad
router.get('/api/facebook/ads/:adId/variations', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { adId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT 
        v.id,
        v.creative_id,
        v.variation_type,
        v.variation_text,
        v.variation_hash,
        v.variation_url,
        v.variation_index
      FROM marketing.fb_creative_variations v
      WHERE v.ad_id = $1 AND v.tenant_id = $2
      ORDER BY v.variation_type, v.variation_index
    `, [adId, tenantId]);

    // Group variations by type
    const variations = {
      titles: result.rows.filter((v: any) => v.variation_type === 'title'),
      bodies: result.rows.filter((v: any) => v.variation_type === 'body'),
      descriptions: result.rows.filter((v: any) => v.variation_type === 'description'),
      images: result.rows.filter((v: any) => v.variation_type === 'image'),
      videos: result.rows.filter((v: any) => v.variation_type === 'video')
    };

    res.json(variations);
  } catch (error: any) {
    console.error('Error fetching creative variations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Manually recompute aggregated metrics from existing insights (no Facebook API calls)
router.post('/api/facebook/accounts/:accountId/recompute-metrics', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    console.log('🔄 Recomputing aggregated metrics from existing insights...');

    // Get all campaigns for this account
    const campaignsToAggregate = await query(`
      SELECT campaign_id, status, objective FROM marketing.fb_campaigns
      WHERE fb_account_id = $1 AND tenant_id = $2
    `, [accountId, tenantId]);

    console.log(`Found ${campaignsToAggregate.rows.length} campaigns to aggregate`);

    for (const campaign of campaignsToAggregate.rows) {
      try {
        await facebookAggregationService.computeAndStoreAllWindows(
          tenantId,
          campaign.campaign_id,
          'campaign',
          campaign.status,
          campaign.objective
        );
        console.log(`✓ Campaign ${campaign.campaign_id} aggregated`);
      } catch (aggError: any) {
        console.error(`✗ Error computing aggregated metrics for campaign ${campaign.campaign_id}:`, aggError.message);
      }
    }

    // Get all ad sets
    const adSetsToAggregate = await query(`
      SELECT adset_id, status FROM marketing.fb_ad_sets
      WHERE fb_campaign_id IN (
        SELECT id FROM marketing.fb_campaigns WHERE fb_account_id = $1 AND tenant_id = $2
      )
    `, [accountId, tenantId]);

    console.log(`Found ${adSetsToAggregate.rows.length} ad sets to aggregate`);

    for (const adSet of adSetsToAggregate.rows) {
      try {
        await facebookAggregationService.computeAndStoreAllWindows(
          tenantId,
          adSet.adset_id,
          'adset',
          adSet.status
        );
      } catch (aggError: any) {
        console.error(`✗ Error computing aggregated metrics for ad set ${adSet.adset_id}:`, aggError.message);
      }
    }

    // Get all ads
    const adsToAggregate = await query(`
      SELECT ad_id, status FROM marketing.fb_ads
      WHERE fb_adset_id IN (
        SELECT id FROM marketing.fb_ad_sets 
        WHERE fb_campaign_id IN (
          SELECT id FROM marketing.fb_campaigns WHERE fb_account_id = $1 AND tenant_id = $2
        )
      )
    `, [accountId, tenantId]);

    console.log(`Found ${adsToAggregate.rows.length} ads to aggregate`);

    for (const ad of adsToAggregate.rows) {
      try {
        await facebookAggregationService.computeAndStoreAllWindows(
          tenantId,
          ad.ad_id,
          'ad',
          ad.status
        );
      } catch (aggError: any) {
        console.error(`✗ Error computing aggregated metrics for ad ${ad.ad_id}:`, aggError.message);
      }
    }

    console.log('✅ Aggregated metrics recomputation completed');
    res.json({ 
      success: true, 
      campaigns: campaignsToAggregate.rows.length,
      adSets: adSetsToAggregate.rows.length,
      ads: adsToAggregate.rows.length
    });
  } catch (error: any) {
    console.error('Error recomputing metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate AI ad variations
router.post('/api/facebook/ai/generate-variations', async (req, res) => {
  try {
    const { prompt, count = 3 } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const variations = await adVariationGenerator.generateVariations({
      original_body: prompt,
      original_title: prompt,
      ad_name: 'Manual Generation',
      target_audience: 'general',
      variations_count: count,
    });
    res.json({ variations });
  } catch (error: any) {
    console.error('Error generating ad variations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Improve ad copy with AI
router.post('/api/facebook/ai/improve-copy', async (req, res) => {
  try {
    const { copy, targetAudience } = req.body;

    if (!copy) {
      return res.status(400).json({ error: 'Copy is required' });
    }

    const variations = await adVariationGenerator.generateVariations({
      original_body: copy,
      original_title: copy,
      ad_name: 'Copy Improvement',
      target_audience: targetAudience || 'general',
      variations_count: 1,
    });
    
    const improvedCopy = variations[0]?.body || copy;
    res.json({ improvedCopy });
  } catch (error: any) {
    console.error('Error improving ad copy:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get daily trend data for cost per conversion
router.get('/api/facebook/trends/:objectType/:objectId/cpa', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectType, objectId } = req.params;
    const { timeWindow = '30d' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!['campaign', 'adset', 'ad'].includes(objectType)) {
      return res.status(400).json({ error: 'Invalid object type' });
    }

    // Facebook's "Last N Days" excludes current day completely
    // "Last 7 Days" on Nov 28 = Nov 21-27 (yesterday back 7 days)
    const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - 1); // Yesterday
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days); // N days back from today

    // Fetch daily insights and calculate CPA for each day
    // Note: Use only 'lead' for leads to avoid double counting with 'onsite_conversion.lead_grouped'
    const result = await query(`
      SELECT 
        date_start::date as date,
        COALESCE(SUM(spend), 0) as spend,
        COALESCE(
          SUM(
            COALESCE((
              SELECT SUM((elem->>'value')::int)
              FROM jsonb_array_elements(COALESCE(actions, '[]'::jsonb)) elem
              WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ), 0
        ) as conversions
      FROM marketing.fb_insights
      WHERE tenant_id = $1
        AND object_id = $2
        AND object_type = $3
        AND date_start >= $4
        AND date_start <= $5
      GROUP BY date_start
      ORDER BY date_start ASC
    `, [tenantId, objectId, objectType, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]);

    // Calculate CPA for each day
    const trendData = result.rows.map((row: any) => ({
      date: row.date,
      cpa: row.conversions > 0 ? parseFloat(row.spend) / parseFloat(row.conversions) : 0,
      spend: parseFloat(row.spend),
      conversions: parseInt(row.conversions)
    }));

    res.json({ trend: trendData });
  } catch (error: any) {
    console.error('Error fetching CPA trend:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get performance score for a single object
router.get('/api/facebook/score/:objectType/:objectId', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectType, objectId } = req.params;
    const { timeWindow = '30d' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!['campaign', 'adset', 'ad'].includes(objectType)) {
      return res.status(400).json({ error: 'Invalid object type' });
    }

    const { facebookScoringService } = await import('../services/facebook-scoring');
    const score = await facebookScoringService.calculateScore(
      tenantId,
      objectId,
      objectType as 'campaign' | 'adset' | 'ad',
      timeWindow as '3d' | '7d' | '30d'
    );

    if (!score) {
      return res.status(404).json({ error: 'Score not found or insufficient data' });
    }

    res.json(score);
  } catch (error: any) {
    console.error('Error calculating performance score:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get ranked list of objects with performance scores
router.get('/api/facebook/rankings/:objectType', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectType } = req.params;
    const { timeWindow = '30d', accountId, includeInactive = 'false' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!['campaign', 'adset', 'ad'].includes(objectType)) {
      return res.status(400).json({ error: 'Invalid object type' });
    }

    const { facebookScoringService } = await import('../services/facebook-scoring');
    const rankings = await facebookScoringService.getRankedObjects(
      tenantId,
      objectType as 'campaign' | 'adset' | 'ad',
      timeWindow as '3d' | '7d' | '30d',
      accountId as string,
      includeInactive === 'true'
    );

    res.json({ rankings });
  } catch (error: any) {
    console.error('Error fetching rankings:', error);
    res.status(500).json({ error: error.message });
  }
});

// Calculate and store performance scores for all ads in account
router.post('/api/facebook/accounts/:accountId/calculate-scores', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    console.log('🎯 Starting score calculation for account...');
    
    res.json({ message: 'Score calculation started in background', status: 'calculating' });

    // Run in background
    (async () => {
      try {
        const { facebookScoringService } = await import('../services/facebook-scoring');
        const timeWindows: ('3d' | '7d' | '30d')[] = ['3d', '7d', '30d'];
        
        let totalScoresCalculated = 0;

        // Get all ads for this account
        const adsResult = await query(`
          SELECT a.ad_id, a.ad_name, a.status
          FROM marketing.fb_ads a
          JOIN marketing.fb_ad_sets adset ON a.fb_adset_id = adset.id
          JOIN marketing.fb_campaigns c ON adset.fb_campaign_id = c.id
          WHERE c.fb_account_id = $1 AND c.tenant_id = $2
        `, [accountId, tenantId]);

        console.log(`📊 Calculating scores for ${adsResult.rows.length} ads...`);

        for (const ad of adsResult.rows) {
          for (const timeWindow of timeWindows) {
            const score = await facebookScoringService.calculateScore(
              tenantId,
              ad.ad_id,
              'ad',
              timeWindow
            );

            if (score) {
              // Store the score in the database
              await query(`
                INSERT INTO marketing.fb_performance_scores (
                  tenant_id, entity_id, entity_type, time_window,
                  score, tier, efficiency_score, performance_score, quality_score, volume_score,
                  cpc, cpm, cpa, ctr, roas, top_strength, top_weakness, recommendations
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
                ON CONFLICT (tenant_id, entity_id, entity_type, time_window) 
                DO UPDATE SET
                  score = $5, tier = $6, efficiency_score = $7, performance_score = $8,
                  quality_score = $9, volume_score = $10, cpc = $11, cpm = $12, cpa = $13,
                  ctr = $14, roas = $15, top_strength = $16, top_weakness = $17, 
                  recommendations = $18, updated_at = NOW()
              `, [
                tenantId, ad.ad_id, 'ad', timeWindow,
                score.overall_score, score.performance_tier, score.efficiency_score,
                score.performance_score, score.quality_score, score.volume_score,
                score.cpc, score.cpm, score.cpa, score.ctr, score.roas,
                score.top_strength, score.top_weakness, JSON.stringify(score.recommendations)
              ]);

              totalScoresCalculated++;
            }
          }
        }

        console.log(`✅ Score calculation complete! Calculated ${totalScoresCalculated} scores.`);
      } catch (error: any) {
        console.error('❌ Error during score calculation:', error);
      }
    })();
  } catch (error: any) {
    console.error('Error starting score calculation:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get aggregated metrics for an entity
router.get('/api/facebook/metrics/:objectType/:objectId', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectType, objectId } = req.params;
    const { timeWindow = '30d' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!['campaign', 'adset', 'ad'].includes(objectType)) {
      return res.status(400).json({ error: 'Invalid object type' });
    }

    if (!['3d', '7d', '30d'].includes(timeWindow as string)) {
      return res.status(400).json({ error: 'Invalid time window. Must be 3d, 7d, or 30d' });
    }

    const result = await query(`
      SELECT * FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND object_id = $2
        AND object_type = $3
        AND time_window = $4
    `, [tenantId, objectId, objectType, timeWindow]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Metrics not found' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching aggregated metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all time windows for an entity
router.get('/api/facebook/metrics/:objectType/:objectId/all-windows', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectType, objectId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!['campaign', 'adset', 'ad'].includes(objectType)) {
      return res.status(400).json({ error: 'Invalid object type' });
    }

    const result = await query(`
      SELECT * FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND object_id = $2
        AND object_type = $3
      ORDER BY 
        CASE time_window
          WHEN '3d' THEN 1
          WHEN '7d' THEN 2
          WHEN '30d' THEN 3
        END
    `, [tenantId, objectId, objectType]);

    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching aggregated metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get custom date range metrics for an entity (queries fb_insights directly)
router.get('/api/facebook/metrics/:objectType/:objectId/custom', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectType, objectId } = req.params;
    const { startDate, endDate } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!['campaign', 'adset', 'ad'].includes(objectType)) {
      return res.status(400).json({ error: 'Invalid object type' });
    }

    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    // Query fb_insights directly for the custom date range
    // Note: Use 'lead' OR 'omni_purchase'/'purchase' - NOT 'onsite_conversion.lead_grouped' 
    // to avoid double counting (lead_grouped often duplicates the 'lead' count)
    const result = await query(`
      SELECT 
        'custom' as time_window,
        SUM(spend) as spend,
        SUM(impressions) as impressions,
        SUM(reach) as reach,
        SUM(clicks) as clicks,
        SUM(inline_link_clicks) as inline_link_clicks,
        SUM(unique_clicks) as unique_clicks,
        SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::int)
            FROM jsonb_array_elements(i.actions) elem
            WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
          ), 0)
        ) as conversions,
        SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::numeric)
            FROM jsonb_array_elements(i.action_values) elem
            WHERE elem->>'action_type' IN ('omni_purchase', 'purchase')
          ), 0)
        ) as conversion_value,
        CASE WHEN SUM(impressions) > 0 THEN SUM(clicks)::float / SUM(impressions) * 100 ELSE 0 END as ctr,
        CASE WHEN SUM(clicks) > 0 THEN SUM(spend) / SUM(clicks) ELSE 0 END as cpc,
        CASE WHEN SUM(impressions) > 0 THEN SUM(spend) / SUM(impressions) * 1000 ELSE 0 END as cpm,
        CASE WHEN SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::int)
            FROM jsonb_array_elements(i.actions) elem
            WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
          ), 0)
        ) > 0 
        THEN SUM(spend) / SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::int)
            FROM jsonb_array_elements(i.actions) elem
            WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
          ), 0)
        )
        ELSE 0 END as cpa,
        CASE WHEN SUM(spend) > 0 THEN SUM(
          COALESCE((
            SELECT SUM((elem->>'value')::numeric)
            FROM jsonb_array_elements(i.action_values) elem
            WHERE elem->>'action_type' IN ('omni_purchase', 'purchase')
          ), 0)
        ) / SUM(spend) ELSE 0 END as roas,
        AVG(frequency) as frequency,
        COUNT(DISTINCT date_start) as days_active_in_window,
        MAX(date_start) as last_activity_date
      FROM marketing.fb_insights i
      WHERE tenant_id = $1
        AND object_id = $2
        AND object_type = $3
        AND date_start >= $4::date
        AND date_start <= $5::date
    `, [tenantId, objectId, objectType, startDate, endDate]);

    if (result.rows.length === 0 || result.rows[0].spend === null) {
      return res.status(404).json({ error: 'No data found for this date range' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error('Error fetching custom date range metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get dashboard metrics (for main dashboard)
router.get('/api/facebook/dashboard-metrics', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get campaign counts
    const campaignsResult = await query(`
      SELECT 
        COUNT(*) as total_campaigns,
        COUNT(*) FILTER (WHERE status = 'ACTIVE') as active_campaigns
      FROM marketing.fb_campaigns
      WHERE tenant_id = $1
    `, [tenantId]);

    // Get aggregated insights for the last 30 days
    const insightsResult = await query(`
      SELECT 
        COALESCE(SUM(impressions), 0) as total_impressions,
        COALESCE(SUM(clicks), 0) as total_clicks,
        COALESCE(SUM(spend), 0) as total_spend,
        CASE WHEN SUM(impressions) > 0 
          THEN (SUM(clicks)::float / SUM(impressions)) * 100 
          ELSE 0 
        END as avg_ctr,
        CASE WHEN SUM(clicks) > 0 
          THEN SUM(spend) / SUM(clicks) 
          ELSE 0 
        END as avg_cpc
      FROM marketing.fb_insights
      WHERE tenant_id = $1
        AND date_start >= CURRENT_DATE - INTERVAL '30 days'
    `, [tenantId]);

    const metrics = insightsResult.rows[0] || {};
    const campaigns = campaignsResult.rows[0] || {};

    res.json({
      total_spend: parseFloat(metrics.total_spend) || 0,
      total_impressions: parseInt(metrics.total_impressions) || 0,
      total_clicks: parseInt(metrics.total_clicks) || 0,
      avg_ctr: parseFloat(metrics.avg_ctr) || 0,
      avg_cpc: parseFloat(metrics.avg_cpc) || 0,
      total_campaigns: parseInt(campaigns.total_campaigns) || 0,
      active_campaigns: parseInt(campaigns.active_campaigns) || 0
    });
  } catch (error: any) {
    console.error('Error fetching dashboard metrics:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get dashboard overview
router.get('/api/facebook/dashboard/overview', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const accountsResult = await query(`
      SELECT COUNT(*) as count FROM marketing.fb_ad_accounts
      WHERE tenant_id = $1
    `, [tenantId]);

    const campaignsResult = await query(`
      SELECT COUNT(*) as count FROM marketing.fb_campaigns
      WHERE tenant_id = $1 AND status = 'ACTIVE'
    `, [tenantId]);

    const insightsResult = await query(`
      SELECT 
        SUM(impressions) as total_impressions,
        SUM(clicks) as total_clicks,
        SUM(spend) as total_spend,
        AVG(ctr) as avg_ctr,
        AVG(cpm) as avg_cpm
      FROM marketing.fb_insights
      WHERE tenant_id = $1
        AND date_start >= CURRENT_DATE - INTERVAL '30 days'
        AND object_type = 'campaign'
    `, [tenantId]);

    res.json({
      accounts: parseInt(accountsResult.rows[0].count),
      active_campaigns: parseInt(campaignsResult.rows[0].count),
      total_impressions: parseInt(insightsResult.rows[0].total_impressions || '0'),
      total_clicks: parseInt(insightsResult.rows[0].total_clicks || '0'),
      total_spend: parseFloat(insightsResult.rows[0].total_spend || '0'),
      avg_ctr: parseFloat(insightsResult.rows[0].avg_ctr || '0'),
      avg_cpm: parseFloat(insightsResult.rows[0].avg_cpm || '0')
    });
  } catch (error: any) {
    console.error('Error fetching dashboard overview:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get account summary for a specific time window
router.get('/api/facebook/accounts/:accountId/summary/:timeWindow', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { accountId, timeWindow } = req.params;
    const { status, startDate, endDate, campaignId, adSetId, adId, viewLevel = 'campaign' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const isCustom = timeWindow === 'custom';
    if (!isCustom && !['3d', '7d', '30d'].includes(timeWindow)) {
      return res.status(400).json({ error: 'Invalid time window. Must be 3d, 7d, 30d, or custom' });
    }

    // Validate custom date range
    if (isCustom && (!startDate || !endDate)) {
      return res.status(400).json({ error: 'Custom time window requires startDate and endDate query parameters' });
    }

    // Validate status filter if provided
    if (status && !['active', 'paused'].includes(status as string)) {
      return res.status(400).json({ error: 'Invalid status. Must be active or paused' });
    }

    // Look up internal account id from the account_id string
    const accountLookup = await query(`
      SELECT id FROM marketing.fb_ad_accounts 
      WHERE account_id = $1 AND tenant_id = $2
    `, [accountId, tenantId]);
    
    if (accountLookup.rows.length === 0) {
      return res.status(404).json({ error: 'Account not found' });
    }
    const internalAccountId = accountLookup.rows[0].id;

    // Determine which object IDs to query based on view level
    let objectIds: string[] = [];
    let objectType: 'campaign' | 'adset' | 'ad' = 'campaign';

    if (adId && typeof adId === 'string') {
      // Specific ad requested
      objectIds = [adId];
      objectType = 'ad';
    } else if (adSetId && typeof adSetId === 'string') {
      // Specific ad set requested - if viewLevel is 'ad', get all ads in ad set
      if (viewLevel === 'ad') {
        const adsResult = await query(`
          SELECT ad_id 
          FROM marketing.fb_ads a
          JOIN marketing.fb_ad_sets s ON a.fb_adset_id = s.id
          WHERE s.adset_id = $1 AND a.tenant_id = $2
        `, [adSetId, tenantId]);
        objectIds = adsResult.rows.map((row: any) => row.ad_id);
        objectType = 'ad';
      } else {
        objectIds = [adSetId];
        objectType = 'adset';
      }
    } else if (campaignId && typeof campaignId === 'string') {
      // Specific campaign requested - get appropriate objects based on view level
      if (viewLevel === 'ad') {
        const adsResult = await query(`
          SELECT a.ad_id 
          FROM marketing.fb_ads a
          JOIN marketing.fb_ad_sets s ON a.fb_adset_id = s.id
          JOIN marketing.fb_campaigns c ON s.fb_campaign_id = c.id
          WHERE c.campaign_id = $1 AND a.tenant_id = $2
        `, [campaignId, tenantId]);
        objectIds = adsResult.rows.map((row: any) => row.ad_id);
        objectType = 'ad';
      } else if (viewLevel === 'adset') {
        const adsetsResult = await query(`
          SELECT s.adset_id 
          FROM marketing.fb_ad_sets s
          JOIN marketing.fb_campaigns c ON s.fb_campaign_id = c.id
          WHERE c.campaign_id = $1 AND s.tenant_id = $2
        `, [campaignId, tenantId]);
        objectIds = adsetsResult.rows.map((row: any) => row.adset_id);
        objectType = 'adset';
      } else {
        objectIds = [campaignId];
        objectType = 'campaign';
      }
    } else {
      // No specific filter - get all objects of the requested view level
      if (viewLevel === 'ad') {
        let adsQuery = `
          SELECT a.ad_id 
          FROM marketing.fb_ads a
          JOIN marketing.fb_ad_sets s ON a.fb_adset_id = s.id
          JOIN marketing.fb_campaigns c ON s.fb_campaign_id = c.id
          WHERE c.fb_account_id = $1 AND a.tenant_id = $2
        `;
        if (status === 'active') adsQuery += ` AND a.status = 'ACTIVE'`;
        else if (status === 'paused') adsQuery += ` AND a.status = 'PAUSED'`;
        
        const adsResult = await query(adsQuery, [internalAccountId, tenantId]);
        objectIds = adsResult.rows.map((row: any) => row.ad_id);
        objectType = 'ad';
      } else if (viewLevel === 'adset') {
        let adsetsQuery = `
          SELECT s.adset_id 
          FROM marketing.fb_ad_sets s
          JOIN marketing.fb_campaigns c ON s.fb_campaign_id = c.id
          WHERE c.fb_account_id = $1 AND s.tenant_id = $2
        `;
        if (status === 'active') adsetsQuery += ` AND s.status = 'ACTIVE'`;
        else if (status === 'paused') adsetsQuery += ` AND s.status = 'PAUSED'`;
        
        const adsetsResult = await query(adsetsQuery, [internalAccountId, tenantId]);
        objectIds = adsetsResult.rows.map((row: any) => row.adset_id);
        objectType = 'adset';
      } else {
        // Campaign level (default)
        let campaignsQuery = `
          SELECT campaign_id 
          FROM marketing.fb_campaigns
          WHERE fb_account_id = $1 AND tenant_id = $2
        `;
        if (status === 'active') campaignsQuery += ` AND status = 'ACTIVE'`;
        else if (status === 'paused') campaignsQuery += ` AND status = 'PAUSED'`;

        const campaignsResult = await query(campaignsQuery, [internalAccountId, tenantId]);
        objectIds = campaignsResult.rows.map((row: any) => row.campaign_id);
        objectType = 'campaign';
      }
    }

    if (objectIds.length === 0) {
      return res.json({
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        conversions: 0,
        conversion_value: 0,
        ctr: 0,
        cpc: 0,
        cpm: 0,
        cpa: 0,
        roas: 0,
        daily_data: []
      });
    }

    let summaryResult;
    let dailyResult;

    if (isCustom) {
      // For custom date range, query fb_insights directly
      console.log('🔍 Custom date range query:', { startDate, endDate, objectIds, objectType, tenantId });
      summaryResult = await query(`
        SELECT 
          SUM(spend) as spend,
          SUM(impressions) as impressions,
          SUM(reach) as reach,
          SUM(clicks) as clicks,
          SUM(
            COALESCE((SELECT SUM((elem->>'value')::int)
             FROM jsonb_array_elements(i.actions) elem
             WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ) as conversions,
          SUM(
            COALESCE((
              SELECT SUM((elem->>'value')::numeric)
              FROM jsonb_array_elements(i.action_values) elem
              WHERE elem->>'action_type' IN ('omni_purchase', 'purchase')
            ), 0)
          ) as conversion_value,
          CASE WHEN SUM(impressions) > 0 THEN SUM(clicks)::float / SUM(impressions) * 100 ELSE 0 END as ctr,
          CASE WHEN SUM(clicks) > 0 THEN SUM(spend) / SUM(clicks) ELSE 0 END as cpc,
          CASE WHEN SUM(impressions) > 0 THEN SUM(spend) / SUM(impressions) * 1000 ELSE 0 END as cpm
        FROM marketing.fb_insights i
        WHERE i.tenant_id = $1
          AND i.object_id = ANY($2)
          AND i.object_type = $3
          AND i.date_start >= $4::date
          AND i.date_start <= $5::date
      `, [tenantId, objectIds, objectType, startDate, endDate]);
      console.log('🔍 Custom date range result:', summaryResult.rows[0]);

      // Get daily breakdown for custom range
      dailyResult = await query(`
        SELECT 
          date_start::date as date,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(spend) as spend,
          SUM(
            COALESCE((SELECT SUM((elem->>'value')::int)
             FROM jsonb_array_elements(i.actions) elem
             WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ) as conversions
        FROM marketing.fb_insights i
        WHERE i.tenant_id = $1
          AND i.object_id = ANY($2)
          AND i.object_type = $3
          AND i.date_start >= $4::date
          AND i.date_start <= $5::date
        GROUP BY date_start::date
        ORDER BY date_start::date ASC
      `, [tenantId, objectIds, objectType, startDate, endDate]);
    } else {
      // Sum aggregated metrics across all objects for this time window
      summaryResult = await query(`
        SELECT 
          SUM(spend) as spend,
          SUM(impressions) as impressions,
          SUM(reach) as reach,
          SUM(clicks) as clicks,
          SUM(conversions) as conversions,
          SUM(conversion_value) as conversion_value,
          AVG(ctr) as ctr,
          AVG(cpc) as cpc,
          AVG(cpm) as cpm,
          CASE 
            WHEN SUM(conversions) > 0 THEN SUM(spend) / SUM(conversions)
            ELSE 0 
          END as cpa,
          CASE 
            WHEN SUM(spend) > 0 THEN SUM(conversion_value) / SUM(spend)
            ELSE 0 
          END as roas
        FROM marketing.fb_aggregated_metrics
        WHERE tenant_id = $1
          AND object_id = ANY($2)
          AND object_type = $3
          AND time_window = $4
      `, [tenantId, objectIds, objectType, timeWindow]);

      // Get daily breakdown for chart
      const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;
      dailyResult = await query(`
        SELECT 
          date_start::date as date,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(spend) as spend,
          SUM(
            COALESCE((SELECT SUM((elem->>'value')::int)
             FROM jsonb_array_elements(i.actions) elem
             WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ) as conversions
        FROM marketing.fb_insights i
        WHERE i.tenant_id = $1
          AND i.object_id = ANY($2)
          AND i.object_type = $3
          AND i.date_start >= CURRENT_DATE - INTERVAL '${days} days'
          AND i.date_start <= CURRENT_DATE - INTERVAL '1 day'
        GROUP BY date_start::date
        ORDER BY date_start::date ASC
      `, [tenantId, objectIds, objectType]);
    }

    const summary = summaryResult.rows[0] || {};
    
    const spend = parseFloat(summary.spend || '0');
    const conversions = parseInt(summary.conversions || '0');
    const conversion_value = parseFloat(summary.conversion_value || '0');
    
    // Calculate CPA and ROAS (for both regular and custom timewindows)
    const cpa = summary.cpa !== undefined 
      ? parseFloat(summary.cpa || '0') 
      : (conversions > 0 ? spend / conversions : 0);
    const roas = summary.roas !== undefined 
      ? parseFloat(summary.roas || '0') 
      : (spend > 0 ? conversion_value / spend : 0);

    res.json({
      spend,
      impressions: parseInt(summary.impressions || '0'),
      reach: parseInt(summary.reach || '0'),
      clicks: parseInt(summary.clicks || '0'),
      conversions,
      conversion_value,
      ctr: parseFloat(summary.ctr || '0'),
      cpc: parseFloat(summary.cpc || '0'),
      cpm: parseFloat(summary.cpm || '0'),
      cpa,
      roas,
      daily_data: dailyResult.rows.map((row: any) => ({
        date: row.date,
        impressions: parseInt(row.impressions || '0'),
        clicks: parseInt(row.clicks || '0'),
        spend: parseFloat(row.spend || '0'),
        conversions: parseInt(row.conversions || '0')
      }))
    });
  } catch (error: any) {
    console.error('Error fetching account summary:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get analysis data for a specific object (campaign, ad set, or ad)
router.get('/api/facebook/object-analysis', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectId, objectType, timeWindow = '30d', startDate, endDate } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!objectId || !objectType) {
      return res.status(400).json({ error: 'objectId and objectType are required' });
    }

    const isCustom = timeWindow === 'custom' && startDate && endDate;
    
    // Get days for time window
    const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;

    let metricsResult;
    let dailyResult;

    if (isCustom) {
      // Custom date range - query fb_insights directly
      metricsResult = await query(`
        SELECT 
          SUM(spend) as spend,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(
            COALESCE((SELECT SUM((elem->>'value')::int)
             FROM jsonb_array_elements(i.actions) elem
             WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ) as conversions,
          SUM(
            COALESCE((
              SELECT SUM((elem->>'value')::numeric)
              FROM jsonb_array_elements(i.action_values) elem
              WHERE elem->>'action_type' IN ('omni_purchase', 'purchase')
            ), 0)
          ) as conversion_value,
          CASE WHEN SUM(impressions) > 0 THEN SUM(clicks)::float / SUM(impressions) * 100 ELSE 0 END as ctr,
          CASE WHEN SUM(clicks) > 0 THEN SUM(spend) / SUM(clicks) ELSE 0 END as cpc,
          CASE WHEN SUM(impressions) > 0 THEN SUM(spend) / SUM(impressions) * 1000 ELSE 0 END as cpm
        FROM marketing.fb_insights i
        WHERE i.tenant_id = $1
          AND i.object_id = $2
          AND i.object_type = $3
          AND i.date_start >= $4::date
          AND i.date_start <= $5::date
      `, [tenantId, objectId, objectType, startDate, endDate]);

      dailyResult = await query(`
        SELECT 
          date_start::date as date,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(spend) as spend,
          SUM(
            COALESCE((SELECT SUM((elem->>'value')::int)
             FROM jsonb_array_elements(i.actions) elem
             WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ) as conversions
        FROM marketing.fb_insights i
        WHERE i.tenant_id = $1
          AND i.object_id = $2
          AND i.object_type = $3
          AND i.date_start >= $4::date
          AND i.date_start <= $5::date
        GROUP BY date_start::date
        ORDER BY date_start::date ASC
      `, [tenantId, objectId, objectType, startDate, endDate]);
    } else {
      // Use pre-aggregated metrics for standard time windows
      metricsResult = await query(`
        SELECT 
          SUM(spend) as spend,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(conversions) as conversions,
          SUM(conversion_value) as conversion_value,
          AVG(ctr) as ctr,
          AVG(cpc) as cpc,
          AVG(cpm) as cpm,
          CASE 
            WHEN SUM(conversions) > 0 THEN SUM(spend) / SUM(conversions)
            ELSE 0 
          END as cpa,
          CASE 
            WHEN SUM(spend) > 0 THEN SUM(conversion_value) / SUM(spend)
            ELSE 0 
          END as roas
        FROM marketing.fb_aggregated_metrics
        WHERE tenant_id = $1
          AND object_id = $2
          AND object_type = $3
          AND time_window = $4
      `, [tenantId, objectId, objectType, timeWindow]);

      // Get daily data - use CURRENT_DATE for proper date range (includes yesterday)
      dailyResult = await query(`
        SELECT 
          date_start::date as date,
          SUM(impressions) as impressions,
          SUM(clicks) as clicks,
          SUM(spend) as spend,
          SUM(
            COALESCE((SELECT SUM((elem->>'value')::int)
             FROM jsonb_array_elements(i.actions) elem
             WHERE elem->>'action_type' IN ('onsite_conversion.lead_grouped', 'omni_purchase', 'purchase')
            ), 0)
          ) as conversions
        FROM marketing.fb_insights i
        WHERE i.tenant_id = $1
          AND i.object_id = $2
          AND i.object_type = $3
          AND i.date_start >= CURRENT_DATE - INTERVAL '${days} days'
          AND i.date_start < CURRENT_DATE
        GROUP BY date_start::date
        ORDER BY date_start::date ASC
      `, [tenantId, objectId, objectType]);
    }

    const metrics = metricsResult.rows[0] || {};

    res.json({
      spend: parseFloat(metrics.spend || '0'),
      impressions: parseInt(metrics.impressions || '0'),
      clicks: parseInt(metrics.clicks || '0'),
      conversions: parseInt(metrics.conversions || '0'),
      conversion_value: parseFloat(metrics.conversion_value || '0'),
      ctr: parseFloat(metrics.ctr || '0'),
      cpc: parseFloat(metrics.cpc || '0'),
      cpm: parseFloat(metrics.cpm || '0'),
      cpa: parseFloat(metrics.cpa || '0'),
      roas: parseFloat(metrics.roas || '0'),
      daily_data: dailyResult.rows.map((row: any) => ({
        date: row.date,
        impressions: parseInt(row.impressions || '0'),
        clicks: parseInt(row.clicks || '0'),
        spend: parseFloat(row.spend || '0'),
        conversions: parseInt(row.conversions || '0')
      }))
    });
  } catch (error: any) {
    console.error('Error fetching object analysis:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get AI-powered recommendations
router.get('/api/facebook/recommendations', async (req, res) => {
  try {
    console.log('[Recommendations API] Endpoint called');
    const tenantId = req.session?.userId;
    const { timeWindow = '30d', accountId } = req.query;
    
    console.log(`[Recommendations API] tenantId=${tenantId}, timeWindow=${timeWindow}, accountId=${accountId}`);

    if (!tenantId) {
      console.log('[Recommendations API] No tenant ID - not authenticated');
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { recommendationService } = await import('../services/facebook-recommendation');
    const recommendations = await recommendationService.generateRecommendations(
      tenantId,
      accountId as string | undefined,
      timeWindow as '3d' | '7d' | '30d'
    );

    const summary = recommendationService.generateSummary(recommendations);

    console.log(`[Recommendations API] Generated ${recommendations.length} recommendations`);

    // Get ignored recommendations for filtering
    const ignoredResult = await query(`
      SELECT object_id, recommendation_type
      FROM marketing.fb_ignored_recommendations
      WHERE tenant_id = $1
    `, [tenantId]);
    
    const ignoredSet = new Set(
      ignoredResult.rows.map((r: any) => `${r.object_id}:${r.recommendation_type}`)
    );
    
    // Filter out ignored recommendations
    const filteredRecommendations = recommendations.filter((rec: any) => {
      const key = `${rec.object_id}:${rec.type}`;
      return !ignoredSet.has(key);
    });
    
    // Mark ignored status on all recommendations
    const allRecommendations = recommendations.map((rec: any) => ({
      ...rec,
      is_ignored: ignoredSet.has(`${rec.object_id}:${rec.type}`)
    }));

    res.json({
      recommendations: filteredRecommendations,
      all_recommendations: allRecommendations,
      summary,
      ignored_count: recommendations.length - filteredRecommendations.length,
    });
  } catch (error: any) {
    console.error('[Recommendations API] Error generating recommendations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Ignore a recommendation
router.post('/api/facebook/recommendations/ignore', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { objectId, objectType, recommendationType } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!objectId || !objectType || !recommendationType) {
      return res.status(400).json({ error: 'objectId, objectType, and recommendationType are required' });
    }

    await query(`
      INSERT INTO marketing.fb_ignored_recommendations 
        (tenant_id, object_id, object_type, recommendation_type, ignored_by)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (tenant_id, object_id, recommendation_type) DO NOTHING
    `, [tenantId, objectId, objectType, recommendationType, userId]);

    res.json({ success: true, message: 'Recommendation ignored' });
  } catch (error: any) {
    console.error('Error ignoring recommendation:', error);
    res.status(500).json({ error: error.message });
  }
});

// Un-ignore a recommendation
router.delete('/api/facebook/recommendations/ignore', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { objectId, recommendationType } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    if (!objectId || !recommendationType) {
      return res.status(400).json({ error: 'objectId and recommendationType are required' });
    }

    await query(`
      DELETE FROM marketing.fb_ignored_recommendations 
      WHERE tenant_id = $1 AND object_id = $2 AND recommendation_type = $3
    `, [tenantId, objectId, recommendationType]);

    res.json({ success: true, message: 'Recommendation restored' });
  } catch (error: any) {
    console.error('Error un-ignoring recommendation:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get AI strategic insights
router.get('/api/facebook/ai-insights', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { timeWindow = '30d', accountId } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { facebookScoringService } = await import('../services/facebook-scoring');
    const { aiInsightsService } = await import('../services/ai-insights');

    // Get all performance scores
    const [campaignScores, adsetScores, adScores] = await Promise.all([
      facebookScoringService.getRankedObjects(tenantId, 'campaign', timeWindow as '3d' | '7d' | '30d', accountId as string, false),
      facebookScoringService.getRankedObjects(tenantId, 'adset', timeWindow as '3d' | '7d' | '30d', accountId as string, false),
      facebookScoringService.getRankedObjects(tenantId, 'ad', timeWindow as '3d' | '7d' | '30d', accountId as string, false),
    ]);

    // Get account summary
    const summaryResult = await query(`
      SELECT 
        SUM(spend) as total_spend,
        SUM(conversions) as total_conversions,
        AVG(CASE WHEN spend > 0 THEN conversion_value / spend ELSE 0 END) as avg_roas
      FROM marketing.fb_aggregated_metrics
      WHERE tenant_id = $1
        AND time_window = $2
    `, [tenantId, timeWindow]);

    const accountSummary = summaryResult.rows[0] ? {
      total_spend: parseFloat(summaryResult.rows[0].total_spend || '0'),
      total_conversions: parseInt(summaryResult.rows[0].total_conversions || '0'),
      avg_roas: parseFloat(summaryResult.rows[0].avg_roas || '0'),
    } : undefined;

    const insights = await aiInsightsService.generateInsights({
      campaign_scores: campaignScores,
      adset_scores: adsetScores,
      ad_scores: adScores,
      time_window: timeWindow as string,
      account_summary: accountSummary,
    });

    res.json({ insights });
  } catch (error: any) {
    console.error('Error generating AI insights:', error);
    res.status(500).json({ error: error.message });
  }
});

// Pause a Facebook campaign
router.post('/api/facebook/campaigns/:campaignId/pause', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { campaignId } = req.params;
    const { reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get campaign details
    const campaignResult = await query(`
      SELECT campaign_id, campaign_name, status, account_id
      FROM marketing.fb_campaigns
      WHERE campaign_id = $1 AND tenant_id = $2
    `, [campaignId, tenantId]);

    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    const campaign = campaignResult.rows[0];
    const previousStatus = campaign.status;

    // Get Facebook access token
    const tokenResult = await query(`
      SELECT access_token
      FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
    `, [campaign.account_id, tenantId]);

    if (tokenResult.rows.length === 0) {
      throw new Error('Facebook access token not found');
    }

    const accessToken = tokenResult.rows[0].access_token;

    // Call Facebook Marketing API to pause campaign
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${campaignId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'PAUSED',
          access_token: accessToken,
        }),
      }
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.json();
      throw new Error(error.error?.message || 'Failed to pause campaign');
    }

    // Update local database
    await query(`
      UPDATE marketing.fb_campaigns
      SET status = 'PAUSED', updated_at = NOW()
      WHERE campaign_id = $1 AND tenant_id = $2
    `, [campaignId, tenantId]);

    // Log the action
    await query(`
      INSERT INTO marketing.fb_campaign_action_log
        (tenant_id, user_id, campaign_id, campaign_name, action_type, previous_status, new_status, reason, success)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [tenantId, userId, campaignId, campaign.campaign_name, 'pause', previousStatus, 'PAUSED', reason, true]);

    res.json({
      success: true,
      message: 'Campaign paused successfully',
      campaign_id: campaignId,
      previous_status: previousStatus,
      new_status: 'PAUSED',
    });
  } catch (error: any) {
    console.error('Error pausing campaign:', error);

    // Log failed action
    try {
      const tenantId = req.session?.userId;
      const userId = req.session?.userId;
      const { campaignId } = req.params;
      const { reason } = req.body;

      if (tenantId) {
        await query(`
          INSERT INTO marketing.fb_campaign_action_log
            (tenant_id, user_id, campaign_id, action_type, reason, success, error_message)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [tenantId, userId, campaignId, 'pause', reason, false, error.message]);
      }
    } catch (logError) {
      console.error('Error logging failed pause action:', logError);
    }

    res.status(500).json({ error: error.message });
  }
});

// Enable (unpause) a Facebook campaign
router.post('/api/facebook/campaigns/:campaignId/enable', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { campaignId } = req.params;
    const { reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get campaign details
    const campaignResult = await query(`
      SELECT campaign_id, campaign_name, status, account_id
      FROM marketing.fb_campaigns
      WHERE campaign_id = $1 AND tenant_id = $2
    `, [campaignId, tenantId]);

    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    const campaign = campaignResult.rows[0];
    const previousStatus = campaign.status;

    // Get Facebook access token
    const tokenResult = await query(`
      SELECT access_token
      FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
    `, [campaign.account_id, tenantId]);

    if (tokenResult.rows.length === 0) {
      throw new Error('Facebook access token not found');
    }

    const accessToken = tokenResult.rows[0].access_token;

    // Call Facebook Marketing API to enable campaign
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${campaignId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'ACTIVE',
          access_token: accessToken,
        }),
      }
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.json();
      throw new Error(error.error?.message || 'Failed to enable campaign');
    }

    // Update local database
    await query(`
      UPDATE marketing.fb_campaigns
      SET status = 'ACTIVE', updated_at = NOW()
      WHERE campaign_id = $1 AND tenant_id = $2
    `, [campaignId, tenantId]);

    // Log the action
    await query(`
      INSERT INTO marketing.fb_campaign_action_log
        (tenant_id, user_id, campaign_id, campaign_name, action_type, previous_status, new_status, reason, success)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [tenantId, userId, campaignId, campaign.campaign_name, 'enable', previousStatus, 'ACTIVE', reason, true]);

    res.json({
      success: true,
      message: 'Campaign enabled successfully',
      campaign_id: campaignId,
      previous_status: previousStatus,
      new_status: 'ACTIVE',
    });
  } catch (error: any) {
    console.error('Error enabling campaign:', error);

    // Log failed action
    try {
      const tenantId = req.session?.userId;
      const userId = req.session?.userId;
      const { campaignId } = req.params;
      const { reason } = req.body;

      if (tenantId) {
        await query(`
          INSERT INTO marketing.fb_campaign_action_log
            (tenant_id, user_id, campaign_id, action_type, reason, success, error_message)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [tenantId, userId, campaignId, 'enable', reason, false, error.message]);
      }
    } catch (logError) {
      console.error('Error logging failed enable action:', logError);
    }

    res.status(500).json({ error: error.message });
  }
});

// Pause a Facebook ad set
router.post('/api/facebook/adsets/:adsetId/pause', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { adsetId } = req.params;
    const { reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get ad set details
    const adsetResult = await query(`
      SELECT adset_id, adset_name, status, fb_account_id
      FROM marketing.fb_adsets
      WHERE adset_id = $1 AND tenant_id = $2
    `, [adsetId, tenantId]);

    if (adsetResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ad set not found' });
    }

    const adset = adsetResult.rows[0];
    const previousStatus = adset.status;

    // Get Facebook access token
    const tokenResult = await query(`
      SELECT access_token
      FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
    `, [adset.fb_account_id, tenantId]);

    if (tokenResult.rows.length === 0) {
      throw new Error('Facebook access token not found');
    }

    const accessToken = tokenResult.rows[0].access_token;

    // Call Facebook Marketing API to pause ad set
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${adsetId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'PAUSED',
          access_token: accessToken,
        }),
      }
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.json();
      throw new Error(error.error?.message || 'Failed to pause ad set');
    }

    // Update local database
    await query(`
      UPDATE marketing.fb_adsets
      SET status = 'PAUSED', updated_at = NOW()
      WHERE adset_id = $1 AND tenant_id = $2
    `, [adsetId, tenantId]);

    // Log the action
    await query(`
      INSERT INTO marketing.fb_campaign_action_log
        (tenant_id, user_id, campaign_id, campaign_name, action_type, previous_status, new_status, reason, success)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [tenantId, userId, adsetId, adset.adset_name, 'pause_adset', previousStatus, 'PAUSED', reason, true]);

    res.json({
      success: true,
      message: 'Ad set paused successfully',
      adset_id: adsetId,
      previous_status: previousStatus,
      new_status: 'PAUSED',
    });
  } catch (error: any) {
    console.error('Error pausing ad set:', error);

    // Log failed action
    try {
      const tenantId = req.session?.userId;
      const userId = req.session?.userId;
      const { adsetId } = req.params;
      const { reason } = req.body;

      if (tenantId) {
        await query(`
          INSERT INTO marketing.fb_campaign_action_log
            (tenant_id, user_id, campaign_id, action_type, reason, success, error_message)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [tenantId, userId, adsetId, 'pause_adset', reason, false, error.message]);
      }
    } catch (logError) {
      console.error('Error logging failed pause adset action:', logError);
    }

    res.status(500).json({ error: error.message });
  }
});

// Enable (unpause) a Facebook ad set
router.post('/api/facebook/adsets/:adsetId/enable', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { adsetId } = req.params;
    const { reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get ad set details
    const adsetResult = await query(`
      SELECT adset_id, adset_name, status, fb_account_id
      FROM marketing.fb_adsets
      WHERE adset_id = $1 AND tenant_id = $2
    `, [adsetId, tenantId]);

    if (adsetResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ad set not found' });
    }

    const adset = adsetResult.rows[0];
    const previousStatus = adset.status;

    // Get Facebook access token
    const tokenResult = await query(`
      SELECT access_token
      FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
    `, [adset.fb_account_id, tenantId]);

    if (tokenResult.rows.length === 0) {
      throw new Error('Facebook access token not found');
    }

    const accessToken = tokenResult.rows[0].access_token;

    // Call Facebook Marketing API to enable ad set
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${adsetId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'ACTIVE',
          access_token: accessToken,
        }),
      }
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.json();
      throw new Error(error.error?.message || 'Failed to enable ad set');
    }

    // Update local database
    await query(`
      UPDATE marketing.fb_adsets
      SET status = 'ACTIVE', updated_at = NOW()
      WHERE adset_id = $1 AND tenant_id = $2
    `, [adsetId, tenantId]);

    // Log the action
    await query(`
      INSERT INTO marketing.fb_campaign_action_log
        (tenant_id, user_id, campaign_id, campaign_name, action_type, previous_status, new_status, reason, success)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [tenantId, userId, adsetId, adset.adset_name, 'enable_adset', previousStatus, 'ACTIVE', reason, true]);

    res.json({
      success: true,
      message: 'Ad set enabled successfully',
      adset_id: adsetId,
      previous_status: previousStatus,
      new_status: 'ACTIVE',
    });
  } catch (error: any) {
    console.error('Error enabling ad set:', error);

    // Log failed action
    try {
      const tenantId = req.session?.userId;
      const userId = req.session?.userId;
      const { adsetId } = req.params;
      const { reason } = req.body;

      if (tenantId) {
        await query(`
          INSERT INTO marketing.fb_campaign_action_log
            (tenant_id, user_id, campaign_id, action_type, reason, success, error_message)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [tenantId, userId, adsetId, 'enable_adset', reason, false, error.message]);
      }
    } catch (logError) {
      console.error('Error logging failed enable adset action:', logError);
    }

    res.status(500).json({ error: error.message });
  }
});

// Pause a Facebook ad
router.post('/api/facebook/ads/:adId/pause', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { adId } = req.params;
    const { reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get ad details
    const adResult = await query(`
      SELECT ad_id, ad_name, status, fb_account_id
      FROM marketing.fb_ads
      WHERE ad_id = $1 AND tenant_id = $2
    `, [adId, tenantId]);

    if (adResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    const ad = adResult.rows[0];
    const previousStatus = ad.status;

    // Get Facebook access token
    const tokenResult = await query(`
      SELECT access_token
      FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
    `, [ad.fb_account_id, tenantId]);

    if (tokenResult.rows.length === 0) {
      throw new Error('Facebook access token not found');
    }

    const accessToken = tokenResult.rows[0].access_token;

    // Call Facebook Marketing API to pause ad
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${adId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'PAUSED',
          access_token: accessToken,
        }),
      }
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.json();
      throw new Error(error.error?.message || 'Failed to pause ad');
    }

    // Update local database
    await query(`
      UPDATE marketing.fb_ads
      SET status = 'PAUSED', updated_at = NOW()
      WHERE ad_id = $1 AND tenant_id = $2
    `, [adId, tenantId]);

    // Log the action
    await query(`
      INSERT INTO marketing.fb_campaign_action_log
        (tenant_id, user_id, campaign_id, campaign_name, action_type, previous_status, new_status, reason, success)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [tenantId, userId, adId, ad.ad_name, 'pause_ad', previousStatus, 'PAUSED', reason, true]);

    res.json({
      success: true,
      message: 'Ad paused successfully',
      ad_id: adId,
      previous_status: previousStatus,
      new_status: 'PAUSED',
    });
  } catch (error: any) {
    console.error('Error pausing ad:', error);

    // Log failed action
    try {
      const tenantId = req.session?.userId;
      const userId = req.session?.userId;
      const { adId } = req.params;
      const { reason } = req.body;

      if (tenantId) {
        await query(`
          INSERT INTO marketing.fb_campaign_action_log
            (tenant_id, user_id, campaign_id, action_type, reason, success, error_message)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [tenantId, userId, adId, 'pause_ad', reason, false, error.message]);
      }
    } catch (logError) {
      console.error('Error logging failed pause ad action:', logError);
    }

    res.status(500).json({ error: error.message });
  }
});

// Enable (unpause) a Facebook ad
router.post('/api/facebook/ads/:adId/enable', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const userId = req.session?.userId;
    const { adId } = req.params;
    const { reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get ad details
    const adResult = await query(`
      SELECT ad_id, ad_name, status, fb_account_id
      FROM marketing.fb_ads
      WHERE ad_id = $1 AND tenant_id = $2
    `, [adId, tenantId]);

    if (adResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    const ad = adResult.rows[0];
    const previousStatus = ad.status;

    // Get Facebook access token
    const tokenResult = await query(`
      SELECT access_token
      FROM marketing.fb_ad_accounts
      WHERE account_id = $1 AND tenant_id = $2
    `, [ad.fb_account_id, tenantId]);

    if (tokenResult.rows.length === 0) {
      throw new Error('Facebook access token not found');
    }

    const accessToken = tokenResult.rows[0].access_token;

    // Call Facebook Marketing API to enable ad
    const fbResponse = await fetch(
      `https://graph.facebook.com/v21.0/${adId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'ACTIVE',
          access_token: accessToken,
        }),
      }
    );

    if (!fbResponse.ok) {
      const error = await fbResponse.json();
      throw new Error(error.error?.message || 'Failed to enable ad');
    }

    // Update local database
    await query(`
      UPDATE marketing.fb_ads
      SET status = 'ACTIVE', updated_at = NOW()
      WHERE ad_id = $1 AND tenant_id = $2
    `, [adId, tenantId]);

    // Log the action
    await query(`
      INSERT INTO marketing.fb_campaign_action_log
        (tenant_id, user_id, campaign_id, campaign_name, action_type, previous_status, new_status, reason, success)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [tenantId, userId, adId, ad.ad_name, 'enable_ad', previousStatus, 'ACTIVE', reason, true]);

    res.json({
      success: true,
      message: 'Ad enabled successfully',
      ad_id: adId,
      previous_status: previousStatus,
      new_status: 'ACTIVE',
    });
  } catch (error: any) {
    console.error('Error enabling ad:', error);

    // Log failed action
    try {
      const tenantId = req.session?.userId;
      const userId = req.session?.userId;
      const { adId } = req.params;
      const { reason } = req.body;

      if (tenantId) {
        await query(`
          INSERT INTO marketing.fb_campaign_action_log
            (tenant_id, user_id, campaign_id, action_type, reason, success, error_message)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [tenantId, userId, adId, 'enable_ad', reason, false, error.message]);
      }
    } catch (logError) {
      console.error('Error logging failed enable ad action:', logError);
    }

    res.status(500).json({ error: error.message });
  }
});

// Get campaign action log
router.get('/api/facebook/campaigns/action-log', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { campaignId, limit = '50' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    let queryText = `
      SELECT 
        id,
        campaign_id,
        campaign_name,
        action_type,
        previous_status,
        new_status,
        reason,
        success,
        error_message,
        created_at
      FROM marketing.fb_campaign_action_log
      WHERE tenant_id = $1
    `;
    
    const params: any[] = [tenantId];
    
    if (campaignId) {
      queryText += ` AND campaign_id = $2`;
      params.push(campaignId);
    }
    
    queryText += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
    params.push(parseInt(limit as string));

    const result = await query(queryText, params);

    res.json({
      logs: result.rows,
      total: result.rows.length,
    });
  } catch (error: any) {
    console.error('Error fetching action log:', error);
    res.status(500).json({ error: error.message });
  }
});

// ========================================
// AD VARIATION GENERATOR ROUTES
// ========================================

// Search stock images from Unsplash (free)
router.get('/api/facebook/stock-images/search', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { query: searchQuery, perPage = '30' } = req.query;

    if (!searchQuery || typeof searchQuery !== 'string') {
      return res.status(400).json({ error: 'Search query is required' });
    }

    if (!stockImageService.isConfigured()) {
      return res.status(503).json({ 
        error: 'Stock image service not configured. Please add UNSPLASH_ACCESS_KEY to your environment.' 
      });
    }

    const images = await stockImageService.searchImages(searchQuery, {
      perPage: parseInt(perPage as string),
    });

    console.log(`Stock images returned: ${images.length} images for "${searchQuery}"`);
    if (images.length > 0) {
      console.log('First 5 image details:', images.slice(0, 5).map(img => ({
        id: img.id,
        alt: img.alt?.substring(0, 50),
        photographer: img.photographer,
      })));
    }

    res.json({ images, query: searchQuery });
  } catch (error: any) {
    console.error('Error searching stock images:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get download URLs for Unsplash images (free - no licensing required)
router.post('/api/facebook/stock-images/license', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const { imageIds } = req.body;

    if (!imageIds || !Array.isArray(imageIds) || imageIds.length === 0) {
      return res.status(400).json({ error: 'Image IDs array is required' });
    }

    if (!stockImageService.isConfigured()) {
      return res.status(503).json({ 
        error: 'Stock image service not configured' 
      });
    }

    console.log(`Getting download URLs for ${imageIds.length} Unsplash images for tenant ${tenantId}`);

    const urlMap = await stockImageService.getMultipleImageUrls(imageIds);
    
    const licensedImages = Array.from(urlMap.entries()).map(([id, url]) => ({
      image_id: id,
      download_url: url,
    }));

    res.json({ 
      success: true, 
      licensed_images: licensedImages,
      count: licensedImages.length,
    });
  } catch (error: any) {
    console.error('Error getting stock image URLs:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get smart targeting recommendations for an ad
router.get('/api/facebook/ads/:adId/targeting-recommendations', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { adId } = req.params;
    const { timeWindow = '7d' } = req.query;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const recommendations = await adTargetingRecommendationsService.getRecommendationsForAd(
      tenantId,
      adId,
      timeWindow as '3d' | '7d' | '30d'
    );

    res.json(recommendations);
  } catch (error: any) {
    console.error('Error getting targeting recommendations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Generate AI variations for an ad
router.post('/api/facebook/ads/:adId/generate-variations', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { adId } = req.params;
    const {
      variations_count = 3,
      variation_style = 'creative',
      target_audience,
      campaign_objective,
      generate_images = false,
      use_stock_images = false,
      use_custom_image = false,
      image_style = 'photorealistic',
      product_description,
      source_image_url,
      selected_images = [], // User-selected stock or custom images
    } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Validate: source_image_url is REQUIRED only for DALL-E AI generation (not for stock or custom images)
    if (generate_images && !use_stock_images && !use_custom_image && !source_image_url) {
      return res.status(400).json({ 
        error: 'Source image URL is required for AI image generation' 
      });
    }
    
    // Validate: custom images require at least one selected image
    if (use_custom_image && (!selected_images || selected_images.length === 0)) {
      return res.status(400).json({ 
        error: 'Please upload an image first' 
      });
    }

    // Get the original ad details with full creative data
    const adResult = await query(`
      SELECT 
        a.*,
        c.title,
        c.body,
        c.description,
        c.call_to_action,
        c.image_url,
        c.link_url,
        c.thumbnail_url,
        c.asset_feed_spec
      FROM marketing.fb_ads a
      LEFT JOIN marketing.fb_creative_assets c ON a.ad_id = c.ad_id
      WHERE a.ad_id = $1 AND a.tenant_id = $2
      LIMIT 1
    `, [adId, tenantId]);

    if (adResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ad not found' });
    }

    const ad = adResult.rows[0];
    
    // Get the ad account ID for this tenant
    const adAccountResult = await query(`
      SELECT account_id FROM marketing.fb_ad_accounts
      WHERE tenant_id = $1
      LIMIT 1
    `, [tenantId]);
    
    const fbAdAccountId = adAccountResult.rows[0]?.account_id || null;

    // Extract content from asset_feed_spec if available (Facebook Advantage+ ads store multiple copy options here)
    let effectiveTitle = ad.title || ad.creative_title || '';
    let effectiveBody = ad.body || ad.creative_body || '';
    
    if (ad.asset_feed_spec) {
      const feedSpec = typeof ad.asset_feed_spec === 'string' 
        ? JSON.parse(ad.asset_feed_spec) 
        : ad.asset_feed_spec;
      
      // Get the first title from titles array
      if (feedSpec.titles && feedSpec.titles.length > 0) {
        effectiveTitle = feedSpec.titles[0].text || effectiveTitle;
      }
      
      // Get the first body text from bodies array
      if (feedSpec.bodies && feedSpec.bodies.length > 0) {
        effectiveBody = feedSpec.bodies[0].text || effectiveBody;
      }
    }

    // Use provided source_image_url or fall back to database image/thumbnail
    const effectiveImageUrl = source_image_url || ad.image_url || ad.thumbnail_url;

    console.log(`🎯 Generating ${variations_count} variations for ad "${ad.ad_name}" (${adId})`);
    console.log(`   Title: ${effectiveTitle.substring(0, 50)}...`);
    console.log(`   Body: ${effectiveBody.substring(0, 50)}...`);
    console.log(`   use_stock_images: ${use_stock_images}, generate_images: ${generate_images}`);
    console.log(`   selected_images: ${selected_images?.length || 0} images`);

    // Generate variations using AI (with optional images)
    const variations = await adVariationGenerator.generateVariationsWithImages({
      original_title: effectiveTitle,
      original_body: effectiveBody,
      original_description: ad.description,
      original_cta: ad.call_to_action,
      image_url: effectiveImageUrl,
      link_url: ad.link_url,
      variations_count,
      variation_style,
      target_audience,
      campaign_objective,
      generate_images,
      use_stock_images,
      use_custom_image,
      image_style,
      product_description: product_description || effectiveBody,
      ad_name: ad.ad_name,
      selected_images, // User-selected stock or custom images
    });

    // Generate a unique test group ID
    const testGroupId = `test_${adId}_${Date.now()}`;

    // Get the max existing variation number for this ad to avoid duplicates
    const maxVariationResult = await query(`
      SELECT COALESCE(MAX(variation_number), 0) as max_num
      FROM marketing.ad_test_variations
      WHERE source_ad_id = $1 AND tenant_id = $2
    `, [adId, tenantId]);
    const startingNumber = (maxVariationResult.rows[0]?.max_num || 0) + 1;

    // Save variations to database
    const savedVariations = [];
    for (let i = 0; i < variations.length; i++) {
      const variation = variations[i];
      const variationNumber = startingNumber + i;
      
      // Build the image prompt with stock attribution if applicable
      let imagePromptText = variation.image_prompt || null;
      if (variation.stock_image_attribution) {
        imagePromptText = `Stock photo by ${variation.stock_image_attribution.photographer} on Pexels`;
      }
      
      const insertResult = await query(`
        INSERT INTO marketing.ad_test_variations (
          tenant_id,
          source_ad_id,
          source_ad_name,
          variation_number,
          generated_title,
          generated_body,
          generated_description,
          generated_cta,
          image_url,
          generated_image_url,
          image_prompt,
          link_url,
          generation_prompt,
          test_group_id,
          fb_ad_account_id,
          fb_adset_id,
          status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
        RETURNING *
      `, [
        tenantId,
        adId,
        ad.ad_name,
        variationNumber,
        variation.title,
        variation.body,
        variation.description,
        variation.cta,
        effectiveImageUrl, // Use the effective image URL (including thumbnail)
        variation.generated_image_url || null,
        imagePromptText,
        ad.link_url,
        variation.reasoning,
        testGroupId,
        fbAdAccountId,
        ad.fb_adset_id,
        'draft',
      ]);

      savedVariations.push(insertResult.rows[0]);
    }

    res.json({
      success: true,
      test_group_id: testGroupId,
      variations: savedVariations,
    });
  } catch (error: any) {
    console.error('Error generating ad variations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get AI-generated test variations for an ad
router.get('/api/facebook/ads/:adId/test-variations', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { adId } = req.params;

    console.log('[test-variations] Fetching AI variations for adId:', adId, 'tenantId:', tenantId);

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      SELECT *
      FROM marketing.ad_test_variations
      WHERE source_ad_id = $1 AND tenant_id = $2
      ORDER BY test_group_id DESC, variation_number ASC
    `, [adId, tenantId]);

    console.log('[test-variations] Found', result.rows.length, 'AI variations for adId:', adId);

    // Prevent browser caching to ensure fresh data after generation
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.json(result.rows);
  } catch (error: any) {
    console.error('Error fetching ad variations:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update variation status (approve/reject)
router.patch('/api/facebook/variations/:variationId/status', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { variationId } = req.params;
    const { status, rejected_reason } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const updateData: any = {
      status,
      updated_at: new Date(),
    };

    if (status === 'rejected' && rejected_reason) {
      updateData.rejected_reason = rejected_reason;
    }

    if (status === 'approved') {
      updateData.reviewed_at = new Date();
    }

    const result = await query(`
      UPDATE marketing.ad_test_variations
      SET 
        status = $1,
        reviewed_at = $2,
        rejected_reason = $3,
        updated_at = $4
      WHERE id = $5 AND tenant_id = $6
      RETURNING *
    `, [
      status,
      updateData.reviewed_at || null,
      updateData.rejected_reason || null,
      updateData.updated_at,
      variationId,
      tenantId,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Variation not found' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error('Error updating variation status:', error);
    res.status(500).json({ error: error.message });
  }
});

// Publish variations to Facebook
router.post('/api/facebook/variations/:variationId/publish', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { variationId } = req.params;
    let { pageId } = req.body;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    // Get variation details
    const variationResult = await query(`
      SELECT *
      FROM marketing.ad_test_variations
      WHERE id = $1 AND tenant_id = $2
    `, [variationId, tenantId]);

    if (variationResult.rows.length === 0) {
      return res.status(404).json({ error: 'Variation not found' });
    }

    const variation = variationResult.rows[0];

    if (variation.status !== 'approved') {
      return res.status(400).json({ error: 'Only approved variations can be published' });
    }

    // Auto-detect page ID if not provided
    if (!pageId) {
      console.log('[publish] No pageId provided, attempting auto-detection...');
      
      // First, try to get page_id from source ad's creative
      const creativeDetails = await facebookService.getAdCreativeDetails(variation.source_ad_id);
      if (creativeDetails.pageId) {
        pageId = creativeDetails.pageId;
        console.log('[publish] Got page_id from source ad creative:', pageId);
      } else {
        // Fall back to getting pages from ad account
        console.log('[publish] No page_id in creative, fetching from ad account...');
        const adAccountId = `act_${variation.fb_ad_account_id}`;
        const pages = await facebookService.getAdAccountPages(adAccountId);
        
        if (pages && pages.length > 0) {
          pageId = pages[0].id;
          console.log('[publish] Using first page from ad account:', pageId, pages[0].name);
        } else {
          return res.status(400).json({ 
            error: 'Could not auto-detect Facebook Page. Please ensure your ad account has associated pages.' 
          });
        }
      }
    }

    // Create ad on Facebook
    const createResult = await facebookAdCreator.createFullAd({
      adAccountId: `act_${variation.fb_ad_account_id}`,
      adsetId: variation.fb_adset_id,
      adName: `${variation.source_ad_name} - Variation ${variation.variation_number}`,
      pageId: pageId,
      title: variation.generated_title,
      body: variation.generated_body,
      description: variation.generated_description,
      imageUrl: variation.image_url,
      linkUrl: variation.link_url,
      callToAction: variation.generated_cta,
      status: 'PAUSED',
    });

    if (!createResult.success) {
      return res.status(500).json({ error: createResult.error });
    }

    // Update variation with published ad details
    await query(`
      UPDATE marketing.ad_test_variations
      SET 
        published_ad_id = $1,
        published_creative_id = $2,
        published_at = $3,
        status = 'published',
        updated_at = $4
      WHERE id = $5 AND tenant_id = $6
    `, [
      createResult.adId,
      createResult.creativeId,
      new Date(),
      new Date(),
      variationId,
      tenantId,
    ]);

    res.json({
      success: true,
      ad_id: createResult.adId,
      creative_id: createResult.creativeId,
    });
  } catch (error: any) {
    console.error('Error publishing variation:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete a variation
router.delete('/api/facebook/variations/:variationId', async (req, res) => {
  try {
    const tenantId = req.session?.userId;
    const { variationId } = req.params;

    if (!tenantId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const result = await query(`
      DELETE FROM marketing.ad_test_variations
      WHERE id = $1 AND tenant_id = $2
      RETURNING *
    `, [variationId, tenantId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Variation not found' });
    }

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting variation:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
