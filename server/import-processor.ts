import * as ftp from 'basic-ftp';
import { parse } from 'csv-parse/sync';
import { parseString } from 'xml2js';
import { Writable } from 'stream';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import type { IStorage } from './storage';
import type { InsertVehicle, InsertImportJob } from '@shared/schema';
import { normalizationService } from './normalization-service';
import { cacheService } from './cache-service';
import { parseDelimitedString, ensureImageUrls, ensureFeatures } from './utils/delimiter-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import WebSocket server - will be initialized by server/index.ts
let wss: any = null;

export function setWebSocketServer(websocketServer: any) {
  wss = websocketServer;
}

function broadcastProgress(jobId: string, feedConfigId: string, data: any) {
  if (wss && wss.clients) {
    const message = JSON.stringify({
      type: 'import-progress',
      jobId,
      feedConfigId,
      ...data
    });
    wss.clients.forEach((client: any) => {
      if (client.readyState === 1) { // OPEN
        client.send(message);
      }
    });
  }
}

// Helper to validate if a URL is a valid image URL (not a video, social link, etc.)
function isValidImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  
  const trimmedUrl = url.trim().toLowerCase();
  
  // Exclude empty URLs
  if (!trimmedUrl) return false;
  
  // Exclude video hosting sites
  const videoPatterns = [
    'youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com',
    'tiktok.com', 'facebook.com/watch', 'facebook.com/video',
    'twitter.com', 'x.com', 'instagram.com', 'vine.co',
    'twitch.tv', 'rumble.com', 'bitchute.com'
  ];
  if (videoPatterns.some(pattern => trimmedUrl.includes(pattern))) {
    return false;
  }
  
  // Exclude social media profile links
  const socialPatterns = [
    'linkedin.com', 'facebook.com/profile', 'twitter.com/',
    'instagram.com/', 'pinterest.com/', 'tiktok.com/@'
  ];
  if (socialPatterns.some(pattern => trimmedUrl.includes(pattern))) {
    return false;
  }
  
  // Exclude document/file types that aren't images
  const nonImageExtensions = [
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv',
    '.mp3', '.wav', '.ogg', '.m4a', '.zip', '.rar', '.7z'
  ];
  if (nonImageExtensions.some(ext => trimmedUrl.endsWith(ext))) {
    return false;
  }
  
  // Must start with http:// or https://
  if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
    return false;
  }
  
  return true;
}

// Filter an array of URLs to only include valid image URLs
export function filterValidImageUrls(urls: string[]): string[] {
  return urls.filter(url => isValidImageUrl(url));
}

interface FTPConfig {
  host: string;
  username: string;
  password: string;
  folder: string;
  transferMode: string;
}

// Define all possible vehicle target fields
const VEHICLE_TARGET_FIELDS = [
  // Core identification
  'vertical', 'title', 'year', 'make', 'model', 'type', 'subType', 'bodyType', 'condition', 'vehicleType',
  // Pricing (ONLY TWO FIELDS - all legacy fields removed)
  'retailPrice', 'advertisedPrice',
  // Identification
  'stockNumber', 'vin', 'modelCode', 'trim', 'floorplan',
  // Basic specs
  'mileage', 'location', 'description',
  // Dimensions
  'length', 'width', 'interiorHeight', 'exteriorHeight', 'groundClearance', 'wheelbase', 'weight', 'seatHeight',
  // Capacity & Performance
  'sleeps', 'seats', 'doors', 'horsepower',
  // Fuel & Efficiency
  'fuelType', 'mpgCity', 'mpgHighway',
  // Engine & Drivetrain
  'engine', 'engineType', 'engineDescription', 'engineCC', 'transmission', 'driveTrain', 'drive', 'starter',
  // Colors
  'interiorColor', 'exteriorColor',
  // Features & Media
  'features', 'standardFeatures', 'optionalFeatures', 'imageUrls', 'videoLink', 'videoEmbedCode', 'inventoryUrl',
  // Special
  'oemCertified', 'carfaxHighlights', 'featured', 'homeDelivery', 'inventorySince'
] as const;

// Intelligent column name mapping suggestions
const INTELLIGENT_MAPPINGS: Record<string, string[]> = {
  // Pricing fields (ONLY TWO - all legacy fields removed)
  // retailPrice = MSRP/Sticker Price
  retailPrice: ['retail_price', 'retail', 'retl_price', 'retl', 'msrp', 'manufacturer_suggested_retail_price', 'manufacturers_suggested_retail_price', 'suggested_retail_price', 'srp', 'sticker_price', 'sticker', 'window_sticker', 'stickerprice'],
  // advertisedPrice = Sale/Internet/Advertised Price
  advertisedPrice: ['advertised_price', 'advertised', 'ad_price', 'internet_price', 'web_price', 'selling_price', 'sale_price', 'price', 'list_price', 'our_price', 'your_price'],
  
  // Core identification fields
  year: ['year', 'model_year', 'yr', 'model_yr'],
  make: ['make', 'manufacturer', 'brand', 'mfr'],
  model: ['model', 'model_name', 'modl'],
  trim: ['trim', 'trim_level', 'series', 'package'],
  floorplan: ['floorplan', 'floor_plan', 'floorPlan', 'layout', 'floor', 'plan', 'fp'],
  vin: ['vin', 'vehicle_identification_number', 'serial_number', 'chassis_number'],
  stockNumber: ['stock_number', 'stock', 'stock_no', 'stockno', 'inventory_number', 'unit_number'],
  
  // Vertical classification (for mixed-vertical feeds)
  vertical: ['vertical', 'type', 'vehicle_type', 'category', 'vehicle_category', 'class', 'kind', 'classification', 'vehicle_kind'],
  
  // Type and classification
  type: ['type', 'class', 'rv_type', 'vehicle_class'],
  vehicleType: ['vehicle_type', 'vehicletype', 'veh_type'],
  subType: ['sub_type', 'subtype', 'subcategory', 'sub_class'],
  bodyType: ['body_type', 'bodytype', 'body_style', 'bodystyle', 'style'],
  condition: ['condition', 'status', 'used_new', 'new_used'],
  
  // Core specs
  mileage: ['mileage', 'odometer', 'miles', 'km', 'odo'],
  location: ['location', 'city', 'address', 'state', 'zip', 'zipcode', 'postal_code'],
  
  // Dimensions
  length: ['length', 'len', 'overall_length', 'ext_length'],
  width: ['width', 'wdth', 'overall_width'],
  exteriorHeight: ['exterior_height', 'ext_height', 'overall_height', 'height'],
  interiorHeight: ['interior_height', 'int_height', 'headroom'],
  seatHeight: ['seat_height', 'seatheight', 'saddle_height'],
  weight: ['weight', 'gvwr', 'gross_vehicle_weight', 'dry_weight', 'wt'],
  wheelbase: ['wheelbase', 'wheel_base', 'wb'],
  groundClearance: ['ground_clearance', 'clearance'],
  
  // Capacity
  sleeps: ['sleeps', 'sleeping_capacity', 'beds', 'sleep_capacity'],
  seats: ['seats', 'seating_capacity', 'passengers', 'passenger_capacity', 'seating', 'num_seats'],
  doors: ['doors', 'door_count', 'num_doors'],
  
  // Engine & Performance
  engine: ['engine', 'motor', 'engine_desc'],
  engineType: ['engine_type', 'enginetype', 'engine_config'],
  engineDescription: ['engine_description', 'engine_desc', 'engine_details'],
  engineCC: ['engine_cc', 'cc', 'displacement', 'engine_displacement'],
  horsepower: ['horsepower', 'hp', 'power', 'bhp'],
  transmission: ['transmission', 'trans', 'tranny', 'gearbox'],
  driveTrain: ['drive_train', 'drivetrain', '4wd', 'fwd', 'awd', 'rwd'],
  starter: ['starter', 'start_type', 'starting_system', 'ignition'],
  
  // Fuel & Efficiency
  fuelType: ['fuel_type', 'fuel', 'fueltype', 'fuel_kind'],
  mpgCity: ['mpg_city', 'city_mpg', 'mpg_c'],
  mpgHighway: ['mpg_highway', 'highway_mpg', 'mpg_h', 'hwy_mpg'],
  
  // Colors
  exteriorColor: ['exterior_color', 'ext_color', 'color', 'paint_color', 'outside_color'],
  interiorColor: ['interior_color', 'int_color', 'inside_color', 'upholstery_color'],
  
  // Content & Media
  title: ['title', 'name', 'listing_title', 'vehicle_title'],
  description: ['description', 'desc', 'details', 'notes', 'comments', 'remarks'],
  features: ['features', 'amenities', 'options', 'equipment', 'feature_list'],
  standardFeatures: ['standard_features', 'std_features', 'standard_equipment'],
  optionalFeatures: ['optional_features', 'opt_features', 'optional_equipment', 'added_options'],
  imageUrls: ['images', 'image_urls', 'photos', 'pictures', 'image', 'photo_urls'],
  videoLink: ['video_link', 'video_url', 'video', 'youtube_link'],
  inventoryUrl: ['inventory_url', 'listing_url', 'detail_url', 'vehicle_url', 'url', 'link', 'web_link', 'website_url'],
  
  // Special fields
  oemCertified: ['oem_certified', 'certified', 'cpo', 'certified_pre_owned'],
  carfaxHighlights: ['carfax_highlights', 'carfax', 'vehicle_history'],
  featured: ['featured', 'is_featured', 'special', 'highlight'],
  homeDelivery: ['home_delivery', 'delivery_available', 'can_deliver'],
  modelCode: ['model_code', 'modelcode', 'code'],
  inventorySince: ['inventory_since', 'date_added', 'stock_date', 'in_stock_date']
};

// Normalize vertical values to standard slugs
function normalizeVertical(rawVertical: string | null | undefined): string | null {
  if (!rawVertical) return null;
  
  const normalized = String(rawVertical).toLowerCase().trim();
  
  // Map common variations to standard vertical slugs
  const verticalMappings: Record<string, string> = {
    // RV variations
    'rv': 'rv',
    'rvs': 'rv',
    'motorhome': 'rv',
    'motor home': 'rv',
    'camper': 'rv',
    'recreational vehicle': 'rv',
    'travel trailer': 'rv',
    'fifth wheel': 'rv',
    '5th wheel': 'rv',
    
    // Boat variations (includes PWC)
    'boat': 'boat',
    'boats': 'boat',
    'watercraft': 'boat',
    'pwc': 'boat',
    'jetski': 'boat',
    'jet ski': 'boat',
    'waverunner': 'boat',
    'sea doo': 'boat',
    'personal watercraft': 'boat',
    
    // Cycle (motorcycles) variations
    'cycle': 'cycle',
    'motorcycle': 'cycle',
    'motorcycles': 'cycle',
    'bike': 'cycle',
    'motorbike': 'cycle',
    'cruiser': 'cycle',
    'sport bike': 'cycle',
    
    // ATV variations
    'atv': 'atv',
    'atvs': 'atv',
    'quad': 'atv',
    'four wheeler': 'atv',
    '4-wheeler': 'atv',
    'side-by-side': 'atv',
    'utv': 'atv',
    'utility vehicle': 'atv',
    
    // Auto variations
    'auto': 'auto',
    'autos': 'auto',
    'automobile': 'auto',
    'car': 'auto',
    'cars': 'auto',
    'truck': 'auto',
    'trucks': 'auto',
    'suv': 'auto',
    'vehicle': 'auto',
    'sedan': 'auto',
    'coupe': 'auto',
    
    // Snowmobile variations
    'snowmobile': 'snowmobile',
    'snowmobiles': 'snowmobile',
    'sled': 'snowmobile',
    'snow machine': 'snowmobile',
  };
  
  return verticalMappings[normalized] || null;
}

export class ImportProcessor {
  constructor(private storage: IStorage) {}

  // Process multiple import jobs that share the same feed URL
  async processGroupedImportJobs(jobIds: string[]): Promise<void> {
    console.log(`[ImportProcessor] Starting grouped import for ${jobIds.length} jobs`);
    
    if (jobIds.length === 0) {
      console.log('[ImportProcessor] No jobs to process');
      return;
    }

    // If only one job, use the standard single job processor
    if (jobIds.length === 1) {
      return this.processImportJob(jobIds[0]);
    }

    try {
      // Get all import jobs
      const jobs = await Promise.all(jobIds.map(id => this.storage.getImportJob(id)));
      const validJobs = jobs.filter(j => j !== null) as any[];
      
      if (validJobs.length === 0) {
        throw new Error('No valid import jobs found');
      }

      // Get all feed configs to check if they can be grouped
      const feedConfigs = await Promise.all(
        validJobs.map(job => this.storage.getFeedConfig(job.feedConfigId))
      );
      
      // Group jobs by their connection config (only group feeds with IDENTICAL credentials)
      const configGroups = new Map<string, { jobs: any[], feedConfig: any }>();
      for (let i = 0; i < validJobs.length; i++) {
        const job = validJobs[i];
        const feedConfig = feedConfigs[i];
        if (!feedConfig) continue;
        
        // Use connection config as grouping key
        const configKey = feedConfig.connectionConfig;
        if (!configGroups.has(configKey)) {
          configGroups.set(configKey, { jobs: [], feedConfig });
        }
        configGroups.get(configKey)!.jobs.push(job);
      }
      
      // If feeds have different credentials, process them separately
      if (configGroups.size > 1) {
        console.log(`[ImportProcessor] Found ${configGroups.size} different connection configs - processing separately`);
        for (const [configKey, group] of configGroups) {
          if (group.jobs.length === 1) {
            await this.processImportJob(group.jobs[0].id);
          } else {
            // Process this group together
            await this.processGroupedImportJobs(group.jobs.map((j: any) => j.id));
          }
        }
        return;
      }

      // Update all jobs to running
      await Promise.all(
        validJobs.map(job => 
          this.storage.updateImportJob(job.id, {
            status: 'running',
            startedAt: new Date(),
          })
        )
      );

      // Broadcast progress to all jobs
      validJobs.forEach(job => {
        broadcastProgress(job.id, job.feedConfigId, {
          phase: 'downloading',
          message: `Downloading shared feed data (${validJobs.length} locations)...`,
          progress: 0
        });
      });

      // Get the first feed configuration (all share the same URL - verified above)
      const firstFeedConfig = await this.storage.getFeedConfig(validJobs[0].feedConfigId);
      if (!firstFeedConfig) {
        throw new Error(`Feed config ${validJobs[0].feedConfigId} not found`);
      }

      // **SINGLE DOWNLOAD** - Download data once for all feeds
      // Handle both plain URL strings and JSON objects
      let parsedConfig: any;
      if (typeof firstFeedConfig.connectionConfig === 'string') {
        // Try to parse as JSON first
        try {
          parsedConfig = JSON.parse(firstFeedConfig.connectionConfig);
        } catch {
          // If JSON parse fails, it's a plain URL string
          parsedConfig = { url: firstFeedConfig.connectionConfig };
        }
      } else {
        parsedConfig = firstFeedConfig.connectionConfig;
      }
      
      console.log(`[ImportProcessor] Downloading shared feed: ${parsedConfig.url || 'FTP feed'}`);
      let allRecords: any[] = [];
      
      if (firstFeedConfig.feedType === 'ftp') {
        allRecords = await this.processFTPFeed(firstFeedConfig.connectionConfig);
      } else if (firstFeedConfig.feedType === 'csv' || firstFeedConfig.feedType === 'manual_upload') {
        allRecords = await this.processCSVFeed(firstFeedConfig.connectionConfig);
      } else if (firstFeedConfig.feedType === 'xml') {
        allRecords = await this.processXMLFeed(firstFeedConfig.connectionConfig);
      } else if (firstFeedConfig.feedType === 'json') {
        allRecords = await this.processJSONFeed(firstFeedConfig.connectionConfig);
      } else if (firstFeedConfig.feedType === 'api') {
        allRecords = await this.processAPIFeed(firstFeedConfig.connectionConfig);
      }

      console.log(`[ImportProcessor] Downloaded ${allRecords.length} total records for ${validJobs.length} feeds`);
      
      // Broadcast download complete to all jobs
      validJobs.forEach(job => {
        broadcastProgress(job.id, job.feedConfigId, {
          phase: 'downloaded',
          message: `Downloaded ${allRecords.length.toLocaleString()} records (processing for ${validJobs.length} locations)`,
          totalRecords: allRecords.length,
          progress: 10
        });
      });

      // Pre-load all attribute definitions once (shared across all feeds)
      const allAttributeDefinitions = await this.storage.getAllAttributeDefinitions();
      const attributeDefinitionsMap = new Map(
        allAttributeDefinitions.map(attr => [attr.name, attr])
      );
      console.log(`[ImportProcessor] Cached ${allAttributeDefinitions.length} attribute definitions`);

      // **PROCESS EACH FEED** - Apply individual location filters and save
      for (let feedIndex = 0; feedIndex < validJobs.length; feedIndex++) {
        const job = validJobs[feedIndex];
        console.log(`[ImportProcessor] Processing feed ${feedIndex + 1}/${validJobs.length} (Job: ${job.id})`);
        
        try {
          // Get this feed's configuration
          const feedConfig = await this.storage.getFeedConfig(job.feedConfigId);
          if (!feedConfig) {
            throw new Error(`Feed config ${job.feedConfigId} not found`);
          }

          // Get dealer info for location label
          const dealer = await this.storage.getDealer(feedConfig.dealerId);
          const locationLabel = feedConfig.locationFilterValue || dealer?.name || 'Unknown Location';

          // Apply location filter for this specific feed
          let filteredRecords = [...allRecords]; // Start with all records
          
          if (feedConfig.locationFilterEnabled && feedConfig.locationFilterField && feedConfig.locationFilterValue) {
            const originalCount = filteredRecords.length;
            const filterField = feedConfig.locationFilterField;
            const filterOperator = feedConfig.locationFilterOperator || 'equals';
            const filterValue = feedConfig.locationFilterValue;

            // DEBUG: Log first 3 sample values for the filter field
            console.log(`[ImportProcessor] Location filter for ${feedConfig.dealerId}:`);
            console.log(`  Field: "${filterField}", Operator: "${filterOperator}", Value: "${filterValue}"`);
            const sampleValues = filteredRecords.slice(0, 3).map(r => r[filterField]);
            console.log(`  Sample field values from feed:`, sampleValues);

            filteredRecords = filteredRecords.filter(record => {
              const recordValue = String(record[filterField] || '').trim();
              const targetValue = filterValue.trim();

              switch (filterOperator) {
                case 'equals':
                  return recordValue.toLowerCase() === targetValue.toLowerCase();
                case 'contains':
                  return recordValue.toLowerCase().includes(targetValue.toLowerCase());
                case 'starts_with':
                  return recordValue.toLowerCase().startsWith(targetValue.toLowerCase());
                case 'ends_with':
                  return recordValue.toLowerCase().endsWith(targetValue.toLowerCase());
                default:
                  return recordValue.toLowerCase() === targetValue.toLowerCase();
              }
            });

            console.log(`[ImportProcessor] Location filter result: ${originalCount} → ${filteredRecords.length} records (${filterValue})`);
            
            broadcastProgress(job.id, job.feedConfigId, {
              phase: 'filtering',
              message: `Filtered to ${filteredRecords.length.toLocaleString()} records for "${filterValue}"`,
              location: locationLabel,
              feedIndex: feedIndex + 1,
              totalFeeds: validJobs.length,
              totalRecords: filteredRecords.length,
              progress: 15
            });
          }

          // Get column mappings for this feed
          const columnMappings = await this.storage.getColumnMappingsByFeedConfig(job.feedConfigId);
          
          broadcastProgress(job.id, job.feedConfigId, {
            phase: 'processing',
            message: `Building vehicles in memory for ${locationLabel}...`,
            location: locationLabel,
            feedIndex: feedIndex + 1,
            totalFeeds: validJobs.length,
            progress: 20
          });

          // Build vehicles in memory
          const vehiclesToImport: Array<{ vehicle: InsertVehicle; extendedAttributes: Array<{ attributeName: string; value: any }> }> = [];
          let buildSuccessCount = 0;
          let buildFailCount = 0;
          const errors: string[] = [];

          for (let i = 0; i < filteredRecords.length; i++) {
            const record = filteredRecords[i];
            try {
              const vehicleData = await this.buildVehicleFromRecord(
                record, 
                feedConfig.dealerId, 
                columnMappings,
                feedConfig
              );
              vehiclesToImport.push(vehicleData);
              buildSuccessCount++;
              
              // Broadcast progress every 100 records
              if ((i + 1) % 100 === 0 || (i + 1) === filteredRecords.length) {
                const percent = 20 + Math.floor((i + 1) / filteredRecords.length * 30);
                broadcastProgress(job.id, job.feedConfigId, {
                  phase: 'processing',
                  message: `Processing ${locationLabel}... ${(i + 1).toLocaleString()} / ${filteredRecords.length.toLocaleString()}`,
                  location: locationLabel,
                  feedIndex: feedIndex + 1,
                  totalFeeds: validJobs.length,
                  processed: i + 1,
                  totalRecords: filteredRecords.length,
                  progress: percent
                });
              }
            } catch (error) {
              buildFailCount++;
              errors.push(`Row error: ${error instanceof Error ? error.message : String(error)}`);
            }
          }
          
          console.log(`[ImportProcessor] Built ${buildSuccessCount} vehicles for dealer ${feedConfig.dealerId} (${buildFailCount} failed)`);

          // Save to database
          broadcastProgress(job.id, job.feedConfigId, {
            phase: 'saving',
            message: `Saving ${buildSuccessCount.toLocaleString()} vehicles for ${locationLabel}...`,
            location: locationLabel,
            feedIndex: feedIndex + 1,
            totalFeeds: validJobs.length,
            progress: 60
          });
          
          const { successCount, failCount: insertFailCount } = await this.storage.replaceVehiclesForDealer(
            feedConfig.dealerId,
            vehiclesToImport,
            attributeDefinitionsMap
          );
          
          console.log(`[ImportProcessor] Saved ${successCount} vehicles for dealer ${feedConfig.dealerId}`);
          
          // Invalidate all caches after successful import
          cacheService.invalidateAll();
          console.log(`[ImportProcessor] Cache invalidated after import for dealer ${feedConfig.dealerId}`);

          // Update this job with results
          const totalFailCount = buildFailCount + insertFailCount;
          const jobStatus = totalFailCount > 0 ? 'failed' : 'completed';
          
          await this.storage.updateImportJob(job.id, {
            status: jobStatus,
            completedAt: new Date(),
            totalRecords: filteredRecords.length,
            processedRecords: filteredRecords.length,
            successfulRecords: successCount,
            failedRecords: totalFailCount,
            errorLog: errors.length > 0 ? errors.join('\n') : null,
          });

          broadcastProgress(job.id, job.feedConfigId, {
            phase: 'completed',
            message: `Import complete for ${locationLabel}: ${successCount} vehicles`,
            location: locationLabel,
            feedIndex: feedIndex + 1,
            totalFeeds: validJobs.length,
            progress: 100
          });

          // Update feed config with last run times
          // Only update lastSuccessAt if job succeeded to avoid race conditions
          const completedAt = new Date();
          const feedUpdate: any = { lastRunAt: completedAt };
          if (jobStatus === 'completed') {
            feedUpdate.lastSuccessAt = completedAt;
          }
          await this.storage.updateFeedConfig(feedConfig.id, feedUpdate);

        } catch (feedError) {
          console.error(`[ImportProcessor] Failed to process feed ${job.feedConfigId}:`, feedError);
          
          const completedAt = new Date();
          
          // Update this job as failed
          await this.storage.updateImportJob(job.id, {
            status: 'failed',
            completedAt,
            errorLog: `Feed processing failed: ${feedError instanceof Error ? feedError.message : String(feedError)}`
          });

          broadcastProgress(job.id, job.feedConfigId, {
            phase: 'failed',
            message: 'Import failed',
            progress: 0
          });

          // Update feed config with last run time (but not last success since it failed)
          const feedConfig = await this.storage.getFeedConfig(job.feedConfigId);
          if (feedConfig) {
            await this.storage.updateFeedConfig(feedConfig.id, {
              lastRunAt: completedAt,
            });
          }
        }
      }

      console.log(`[ImportProcessor] Grouped import complete for ${validJobs.length} feeds`);

    } catch (error) {
      console.error('[ImportProcessor] Grouped import failed:', error);
      throw error;
    }
  }

  // Analyze CSV and suggest intelligent column mappings
  async analyzeCsvAndSuggestMappings(feedConfig: any): Promise<any> {
    let csvColumns: string[] = [];
    
    try {
      // Download CSV based on feed type
      let records: any[] = [];
      
      if (feedConfig.feedType === 'ftp') {
        records = await this.processFTPFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'csv' || feedConfig.feedType === 'manual_upload') {
        records = await this.processCSVFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'xml') {
        records = await this.processXMLFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'json') {
        records = await this.processJSONFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'api') {
        records = await this.processAPIFeed(feedConfig.connectionConfig);
      }

      // Get ALL unique column names from all records (not just first record)
      // This ensures we capture columns that might be empty in the first record
      const columnSet = new Set<string>();
      for (const record of records) {
        Object.keys(record).forEach(key => columnSet.add(key));
      }
      csvColumns = Array.from(columnSet).sort();
      
      console.log(`[CSV Analysis] Found ${csvColumns.length} unique columns across ${records.length} records`);
      console.log(`[CSV Analysis] First 20 columns:`, csvColumns.slice(0, 20));
      console.log(`[CSV Analysis] Last 20 columns:`, csvColumns.slice(-20));

      // Check mapping dictionary for previous mappings
      // For better suggestions, filter by feedType to get relevant mappings
      const dictionaryMappings = new Map<string, { targetField: string, usageCount: number }>();
      for (const csvColumn of csvColumns) {
        const dictEntries = await this.storage.getMappingDictionaryBySourceField(csvColumn, feedConfig.feedType);
        if (dictEntries.length > 0) {
          // Use the most frequently used mapping for this feed type
          const bestMapping = dictEntries[0]; // Already sorted by usageCount desc
          dictionaryMappings.set(csvColumn, {
            targetField: bestMapping.targetField,
            usageCount: Number(bestMapping.usageCount) || 0
          });
        }
      }

      // Get all extended attribute definitions for matching
      const extendedAttributes = await this.storage.getAllAttributeDefinitions();
      const extAttributeMap = new Map<string, string>();
      for (const attr of extendedAttributes) {
        extAttributeMap.set(attr.name.toLowerCase(), attr.name);
        // Also map by label for better matching
        extAttributeMap.set(attr.label.toLowerCase().replace(/[_\s-]/g, ''), attr.name);
      }

      // Generate intelligent suggestions with sample data
      const suggestions = csvColumns.map(csvColumn => {
        // Strip common prefixes to improve matching
        const strippedColumn = csvColumn
          .replace(/^(properties|property|vehicle|unit|spec|specs|detail|details|attribute|attr)_/i, '');
        
        const normalizedColumn = strippedColumn.toLowerCase().replace(/[_\s-]/g, '');
        
        // Check dictionary first
        let suggestedField: string | null = null;
        let confidence: 'high' | 'medium' | 'low' = 'low';
        let source: 'dictionary' | 'intelligent' = 'intelligent';
        let usageCount = 0;
        
        const dictMapping = dictionaryMappings.get(csvColumn);
        if (dictMapping) {
          suggestedField = dictMapping.targetField;
          confidence = 'high';
          source = 'dictionary';
          usageCount = dictMapping.usageCount;
        } else {
          // Fall back to intelligent mappings for core fields
          for (const [targetField, patterns] of Object.entries(INTELLIGENT_MAPPINGS)) {
            for (const pattern of patterns) {
              const normalizedPattern = pattern.toLowerCase().replace(/[_\s-]/g, '');
              
              if (normalizedColumn === normalizedPattern) {
                suggestedField = targetField;
                confidence = 'high';
                break;
              } else if (normalizedColumn.includes(normalizedPattern) || normalizedPattern.includes(normalizedColumn)) {
                if (!suggestedField) {
                  suggestedField = targetField;
                  confidence = 'medium';
                }
              }
            }
            if (confidence === 'high') break;
          }
          
          // If no core field match, check extended attributes
          if (!suggestedField) {
            const normalizedStripped = strippedColumn.toLowerCase().replace(/[_\s-]/g, '');
            
            // Try exact match on attribute name
            const entries = Array.from(extAttributeMap.entries());
            for (const [normalizedAttr, attrName] of entries) {
              const normalizedAttrClean = normalizedAttr.replace(/[_\s-]/g, '');
              
              if (normalizedStripped === normalizedAttrClean) {
                suggestedField = `ext:${attrName}`;
                confidence = 'high';
                break;
              } else if (normalizedStripped.includes(normalizedAttrClean) || normalizedAttrClean.includes(normalizedStripped)) {
                // Fuzzy match: check if one contains the other
                if (!suggestedField && normalizedAttrClean.length > 3) {
                  suggestedField = `ext:${attrName}`;
                  confidence = 'medium';
                }
              }
            }
          }
        }

        // Determine transformation type based on target field
        let transformationType = 'none';
        if (['retailPrice', 'advertisedPrice', 'mpgCity', 'mpgHighway', 'groundClearance'].includes(suggestedField || '')) {
          transformationType = 'to_decimal';
        } else if (['year', 'mileage', 'length', 'width', 'interiorHeight', 'exteriorHeight', 'seatHeight', 'wheelbase', 'weight', 'sleeps', 'seats', 'doors', 'horsepower', 'engineCC'].includes(suggestedField || '')) {
          transformationType = 'to_integer';
        } else if (['features', 'imageUrls', 'standardFeatures', 'optionalFeatures'].includes(suggestedField || '')) {
          transformationType = 'split_comma';
        } else if (['oemCertified', 'featured', 'homeDelivery'].includes(suggestedField || '')) {
          transformationType = 'to_boolean';
        }

        // Collect sample values from first 100 records (up to 25 non-empty samples)
        // This ensures we find actual data even if the first few records have empty values
        const sampleValues: string[] = [];
        for (let i = 0; i < Math.min(records.length, 100); i++) {
          const value = records[i][csvColumn];
          if (value !== null && value !== undefined && value !== '') {
            // Truncate long values
            const strValue = String(value);
            sampleValues.push(strValue.length > 100 ? strValue.substring(0, 100) + '...' : strValue);
            if (sampleValues.length >= 25) break;
          }
        }

        return {
          sourceColumn: csvColumn,
          targetField: suggestedField, // Use targetField (frontend expects this property name)
          confidence,
          isRequired: ['year', 'make', 'model'].includes(suggestedField || ''),
          transformationType,
          sampleValues, // Add sample values for this column
          source, // 'dictionary' or 'intelligent'
          usageCount // Number of times this mapping was used (for dictionary mappings)
        };
      });

      // Deduplicate: Only keep the best match for each target field
      // This prevents multiple source columns from mapping to the same target
      const targetFieldBestMatch = new Map<string, { index: number; score: number }>();
      
      suggestions.forEach((suggestion, index) => {
        if (!suggestion.targetField) return; // Skip unmapped fields
        
        // Calculate a score: dictionary source (1000) + high confidence (100) + medium (50) + usage count
        const confidenceScore = suggestion.confidence === 'high' ? 100 : suggestion.confidence === 'medium' ? 50 : 0;
        const sourceScore = suggestion.source === 'dictionary' ? 1000 : 0;
        const score = sourceScore + confidenceScore + (suggestion.usageCount || 0);
        
        const existing = targetFieldBestMatch.get(suggestion.targetField);
        if (!existing || score > existing.score) {
          // This is a better match - clear the previous one if it exists
          if (existing) {
            suggestions[existing.index].targetField = null;
            suggestions[existing.index].confidence = 'low';
            console.log(`[CSV Analysis] Dedup: Cleared ${suggestions[existing.index].sourceColumn} -> ${suggestion.targetField} (replaced by ${suggestion.sourceColumn})`);
          }
          targetFieldBestMatch.set(suggestion.targetField, { index, score });
        } else {
          // This is a worse match - clear it
          suggestion.targetField = null;
          suggestion.confidence = 'low';
          console.log(`[CSV Analysis] Dedup: Cleared ${suggestion.sourceColumn} -> duplicate target (kept ${suggestions[existing.index].sourceColumn})`);
        }
      });

      return {
        csvColumns,
        suggestions,
        totalColumns: csvColumns.length,
        sampleData: records.slice(0, 25) // Return first 25 rows as samples
      };
    } catch (error) {
      throw new Error(`CSV analysis failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Aggregates multiple feed rows for the same vehicle (RVOne feeds have 1 row per image)
   * Groups by stockNumber/VIN and collects all image URLs
   */
  private aggregateRecordsByVehicle(records: any[], columnMappings: any[]): any[] {
    // Find which columns map to stockNumber, VIN, and imageUrls
    const stockNumberColumn = columnMappings.find(m => m.targetField === 'stockNumber')?.sourceColumn;
    const vinColumn = columnMappings.find(m => m.targetField === 'vin')?.sourceColumn;
    const imageUrlsColumn = columnMappings.find(m => m.targetField === 'imageUrls')?.sourceColumn;
    
    if (!stockNumberColumn && !vinColumn) {
      console.log('[ImportProcessor] No stockNumber or VIN mapping found, skipping aggregation');
      return records;
    }

    // Group records by stockNumber (or VIN as fallback)
    const vehicleGroups = new Map<string, any[]>();
    
    for (const record of records) {
      const stockNumber = stockNumberColumn ? record[stockNumberColumn] : null;
      const vin = vinColumn ? record[vinColumn] : null;
      const key = stockNumber || vin || Math.random().toString(); // Fallback to random if both missing
      
      if (!vehicleGroups.has(key)) {
        vehicleGroups.set(key, []);
      }
      vehicleGroups.get(key)!.push(record);
    }

    console.log(`[ImportProcessor] Found ${vehicleGroups.size} unique vehicles from ${records.length} rows`);

    // Aggregate each group
    const aggregatedRecords: any[] = [];
    
    for (const [key, group] of Array.from(vehicleGroups.entries())) {
      if (group.length === 1) {
        // Single row - no aggregation needed
        aggregatedRecords.push(group[0]);
      } else {
        // Multiple rows - aggregate them
        const aggregated: any = {};
        const allImageUrls: string[] = [];
        
        // Collect all data from all rows
        for (const row of group) {
          // Collect image URLs
          if (imageUrlsColumn && row[imageUrlsColumn]) {
            const imageUrl = String(row[imageUrlsColumn]).trim();
            if (imageUrl && !allImageUrls.includes(imageUrl)) {
              allImageUrls.push(imageUrl);
            }
          }
          
          // For all other columns, take first non-null value
          for (const column in row) {
            if (column === imageUrlsColumn) continue; // Handle separately
            if (!aggregated[column] && row[column] !== null && row[column] !== undefined && row[column] !== '') {
              aggregated[column] = row[column];
            }
          }
        }
        
        // Set aggregated image URLs
        if (imageUrlsColumn && allImageUrls.length > 0) {
          aggregated[imageUrlsColumn] = allImageUrls.join('|'); // Use pipe separator for buildVehicleFromRecord to split
        }
        
        aggregatedRecords.push(aggregated);
      }
    }

    return aggregatedRecords;
  }

  async processImportJob(jobId: string): Promise<void> {
    console.log(`[ImportProcessor] Starting job ${jobId}`);
    
    try {
      // Get the import job
      const job = await this.storage.getImportJob(jobId);
      if (!job) {
        throw new Error(`Import job ${jobId} not found`);
      }

      // Update status to running
      await this.storage.updateImportJob(jobId, {
        status: 'running',
        startedAt: new Date(),
      });

      broadcastProgress(jobId, job.feedConfigId, {
        phase: 'downloading',
        message: 'Downloading feed data...',
        progress: 0
      });

      // Get the feed configuration
      const feedConfig = await this.storage.getFeedConfig(job.feedConfigId);
      if (!feedConfig) {
        throw new Error(`Feed config ${job.feedConfigId} not found`);
      }

      // Process based on feed type
      let records: any[] = [];
      
      if (feedConfig.feedType === 'ftp') {
        records = await this.processFTPFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'csv' || feedConfig.feedType === 'manual_upload') {
        records = await this.processCSVFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'xml') {
        records = await this.processXMLFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'json') {
        records = await this.processJSONFeed(feedConfig.connectionConfig);
      } else if (feedConfig.feedType === 'api') {
        records = await this.processAPIFeed(feedConfig.connectionConfig);
      }

      console.log(`[ImportProcessor] Downloaded ${records.length} records`);
      
      broadcastProgress(jobId, job.feedConfigId, {
        phase: 'downloaded',
        message: `Downloaded ${records.length.toLocaleString()} records`,
        totalRecords: records.length,
        progress: 10
      });

      // Apply location filter if enabled
      if (feedConfig.locationFilterEnabled && feedConfig.locationFilterField && feedConfig.locationFilterValue) {
        const originalCount = records.length;
        const filterField = feedConfig.locationFilterField;
        const filterOperator = feedConfig.locationFilterOperator || 'equals';
        const filterValue = feedConfig.locationFilterValue;

        records = records.filter(record => {
          const recordValue = String(record[filterField] || '').trim();
          const targetValue = filterValue.trim();

          switch (filterOperator) {
            case 'equals':
              return recordValue.toLowerCase() === targetValue.toLowerCase();
            case 'contains':
              return recordValue.toLowerCase().includes(targetValue.toLowerCase());
            case 'starts_with':
              return recordValue.toLowerCase().startsWith(targetValue.toLowerCase());
            case 'ends_with':
              return recordValue.toLowerCase().endsWith(targetValue.toLowerCase());
            default:
              return recordValue.toLowerCase() === targetValue.toLowerCase();
          }
        });

        const filteredCount = records.length;
        console.log(`[ImportProcessor] Location filter applied: ${originalCount} → ${filteredCount} records (field: ${filterField}, operator: ${filterOperator}, value: ${filterValue})`);
        
        broadcastProgress(jobId, job.feedConfigId, {
          phase: 'downloaded',
          message: `Filtered ${filteredCount.toLocaleString()} of ${originalCount.toLocaleString()} records for location "${filterValue}"`,
          totalRecords: filteredCount,
          progress: 15
        });
      }

      // Get column mappings for this feed
      const columnMappings = await this.storage.getColumnMappingsByFeedConfig(job.feedConfigId);
      console.log(`[ImportProcessor] Using ${columnMappings.length} column mappings`);
      
      // SNAPSHOT APPROACH: Import ALL records (no filtering)
      // Each import represents a complete snapshot of dealer's current inventory
      console.log(`[ImportProcessor] Processing ${records.length} records as snapshot`);

      // Pre-load all attribute definitions to avoid repeated database lookups
      const allAttributeDefinitions = await this.storage.getAllAttributeDefinitions();
      const attributeDefinitionsMap = new Map(
        allAttributeDefinitions.map(attr => [attr.name, attr])
      );
      console.log(`[ImportProcessor] Cached ${allAttributeDefinitions.length} attribute definitions`);

      // PHASE 1: Build all vehicles in memory (fast, no database hits)
      console.log(`[ImportProcessor] Building vehicles in memory...`);
      broadcastProgress(jobId, job.feedConfigId, {
        phase: 'processing',
        message: 'Building vehicles in memory...',
        progress: 20
      });
      
      const vehiclesToImport: Array<{ vehicle: InsertVehicle; extendedAttributes: Array<{ attributeName: string; value: any }> }> = [];
      let buildSuccessCount = 0;
      let buildFailCount = 0;
      const errors: string[] = [];

      // CRITICAL: Aggregate multiple rows for the same vehicle (RVOne feeds have 1 row per image)
      console.log('[ImportProcessor] Aggregating records by stockNumber/VIN...');
      const aggregatedRecords = this.aggregateRecordsByVehicle(records, columnMappings);
      console.log(`[ImportProcessor] Aggregated ${records.length} rows into ${aggregatedRecords.length} unique vehicles`);

      for (let i = 0; i < aggregatedRecords.length; i++) {
        const record = aggregatedRecords[i];
        try {
          const vehicleData = await this.buildVehicleFromRecord(
            record, 
            feedConfig.dealerId, 
            columnMappings,
            feedConfig
          );
          vehiclesToImport.push(vehicleData);
          buildSuccessCount++;
          
          // Broadcast progress every 100 records
          if ((i + 1) % 100 === 0 || (i + 1) === aggregatedRecords.length) {
            const percent = 20 + Math.floor((i + 1) / aggregatedRecords.length * 30);
            broadcastProgress(jobId, job.feedConfigId, {
              phase: 'processing',
              message: `Processing vehicles... ${(i + 1).toLocaleString()} / ${aggregatedRecords.length.toLocaleString()}`,
              processed: i + 1,
              totalRecords: aggregatedRecords.length,
              progress: percent
            });
          }
        } catch (error) {
          buildFailCount++;
          errors.push(`Row error: ${error instanceof Error ? error.message : String(error)}`);
          console.error(`[ImportProcessor] Failed to build vehicle from record:`, error);
        }
      }
      
      console.log(`[ImportProcessor] Built ${buildSuccessCount} vehicles in memory (${buildFailCount} failed)`);

      // PHASE 2: Atomic swap - delete old + insert new in transaction
      console.log(`[ImportProcessor] Performing atomic inventory swap for dealer ${feedConfig.dealerId}...`);
      broadcastProgress(jobId, job.feedConfigId, {
        phase: 'saving',
        message: `Saving ${buildSuccessCount.toLocaleString()} vehicles to database...`,
        progress: 60
      });
      
      const { successCount, failCount: insertFailCount } = await this.storage.replaceVehiclesForDealer(
        feedConfig.dealerId,
        vehiclesToImport,
        attributeDefinitionsMap
      );
      console.log(`[ImportProcessor] Swap complete: ${successCount} inserted, ${insertFailCount} failed`);
      
      // Invalidate all caches after successful import
      cacheService.invalidateAll();
      console.log(`[ImportProcessor] Cache invalidated after import for dealer ${feedConfig.dealerId}`);

      // Update job with results - mark as failed if any records failed
      const totalFailCount = buildFailCount + insertFailCount;
      const jobStatus = totalFailCount > 0 ? 'failed' : 'completed';
      const completedAt = new Date();
      
      await this.storage.updateImportJob(jobId, {
        status: jobStatus,
        completedAt,
        totalRecords: records.length,
        processedRecords: records.length,
        successfulRecords: successCount,
        failedRecords: totalFailCount,
        errorLog: errors.length > 0 ? errors.join('\n') : null,
      });

      broadcastProgress(jobId, job.feedConfigId, {
        phase: 'completed',
        message: `Import complete: ${successCount.toLocaleString()} successful, ${totalFailCount.toLocaleString()} failed`,
        totalRecords: records.length,
        successCount,
        failCount: totalFailCount,
        progress: 100
      });

      // Update feed config with last run times
      // Only update lastSuccessAt if job succeeded to avoid race conditions
      const feedUpdate: any = { lastRunAt: completedAt };
      if (jobStatus === 'completed') {
        feedUpdate.lastSuccessAt = completedAt;
      }
      await this.storage.updateFeedConfig(feedConfig.id, feedUpdate);

      console.log(`[ImportProcessor] Job ${jobId} completed: ${successCount} success, ${totalFailCount} failed out of ${records.length} records`);
    } catch (error) {
      console.error(`[ImportProcessor] Job ${jobId} failed:`, error);
      
      const completedAt = new Date();
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Get job info for feedConfigId before broadcasting error
      const jobInfo = await this.storage.getImportJob(jobId);
      if (jobInfo) {
        // Broadcast error
        broadcastProgress(jobId, jobInfo.feedConfigId, {
          phase: 'error',
          message: `Import failed: ${errorMessage}`,
          progress: 0
        });
      }
      
      // Update job as failed
      await this.storage.updateImportJob(jobId, {
        status: 'failed',
        completedAt,
        errorLog: errorMessage,
      });

      // Update feed config with last run time (but not last success since it failed)
      const job = jobInfo || await this.storage.getImportJob(jobId);
      if (job) {
        const feedConfig = await this.storage.getFeedConfig(job.feedConfigId);
        if (feedConfig) {
          await this.storage.updateFeedConfig(feedConfig.id, {
            lastRunAt: completedAt,
          });
        }
      }
    }
  }

  private async processFTPFeed(connectionConfigJson: string): Promise<any[]> {
    const config: FTPConfig = JSON.parse(connectionConfigJson);
    const client = new ftp.Client();
    client.ftp.verbose = true;

    try {
      console.log(`[ImportProcessor] Connecting to FTP: ${config.host}`);
      
      try {
        await client.access({
          host: config.host,
          user: config.username,
          password: config.password,
          secure: false,
        });
      } catch (error) {
        throw new Error(`FTP connection failed: ${error instanceof Error ? error.message : String(error)}`);
      }

      // Change to the specified folder
      if (config.folder) {
        try {
          await client.cd(config.folder);
        } catch (error) {
          throw new Error(`FTP folder not found (${config.folder}): ${error instanceof Error ? error.message : String(error)}`);
        }
      }

      // List files to find CSV files
      const fileList = await client.list();
      const csvFile = fileList.find(file => 
        file.name.toLowerCase().endsWith('.csv') || 
        file.name.toLowerCase().endsWith('.txt')
      );

      if (!csvFile) {
        throw new Error('No CSV file found in FTP directory');
      }

      console.log(`[ImportProcessor] Downloading file: ${csvFile.name}`);

      // Download the file to memory using proper Writable stream
      const chunks: Buffer[] = [];
      const writableStream = new Writable({
        write(chunk: Buffer, _encoding, callback) {
          chunks.push(chunk);
          callback();
        }
      });

      try {
        await client.downloadTo(writableStream, csvFile.name);
      } catch (error) {
        throw new Error(`FTP download failed (${csvFile.name}): ${error instanceof Error ? error.message : String(error)}`);
      }

      const fileContent = Buffer.concat(chunks).toString('utf-8');
      
      // Parse CSV
      try {
        const records = parse(fileContent, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
          relax_column_count: true, // Allow rows with variable column counts
          relax_quotes: true, // Allow malformed quotes
        });
        return records;
      } catch (error) {
        throw new Error(`CSV parsing failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    } finally {
      client.close();
    }
  }

  private async processCSVFeed(connectionConfigJson: string): Promise<any[]> {
    console.log('[ImportProcessor] processCSVFeed called with connectionConfig:', connectionConfigJson);
    let fileContent: string;
    
    // Support both plain URL string and JSON format for backwards compatibility
    try {
      const config = JSON.parse(connectionConfigJson);
      console.log('[ImportProcessor] Parsed connectionConfig:', JSON.stringify(config, null, 2));
      
      // Check if this is a manual upload (local file)
      if (config.filePath || config.uploadedFile) {
        const fileName = config.fileName || config.uploadedFile || config.filePath;
        console.log('[ImportProcessor] Detected manual upload. Reading uploaded CSV file:', fileName);
        
        // Read from local file system
        // If filePath is absolute path, use it; otherwise join with feed_uploads directory
        const filePath = config.filePath || path.join(__dirname, '../attached_assets/feed_uploads', config.uploadedFile);
        console.log('[ImportProcessor] File path:', filePath);
        console.log('[ImportProcessor] __dirname:', __dirname);
        
        if (!fs.existsSync(filePath)) {
          console.error('[ImportProcessor] ERROR: Uploaded CSV file not found at path:', filePath);
          throw new Error(`Uploaded CSV file not found: ${fileName}`);
        }
        
        console.log('[ImportProcessor] File exists! Reading...');
        fileContent = fs.readFileSync(filePath, 'utf-8');
        console.log('[ImportProcessor] Read uploaded CSV, size:', fileContent.length, 'bytes');
        console.log('[ImportProcessor] First 200 characters:', fileContent.substring(0, 200));
      } else if (config.url) {
        // Download from URL
        const csvUrl = config.url;
        console.log('[ImportProcessor] Fetching CSV from:', csvUrl);
        
        const response = await fetch(csvUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/csv,text/plain,application/csv,*/*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache',
          },
        });
        
        console.log('[ImportProcessor] CSV Response Status:', response.status, response.statusText);
        
        if (!response.ok) {
          throw new Error(`Failed to download CSV: ${response.status} ${response.statusText}. URL: ${csvUrl}`);
        }
        
        fileContent = await response.text();
        console.log('[ImportProcessor] Downloaded CSV, size:', fileContent.length, 'bytes');
      } else {
        throw new Error('CSV configuration must include either a URL, filePath, or uploadedFile');
      }
    } catch (e) {
      // If it's not valid JSON, treat it as a plain URL (backwards compatibility)
      const csvUrl = connectionConfigJson.trim();
      console.log('[ImportProcessor] Fetching CSV from URL (legacy format):', csvUrl);
      
      const response = await fetch(csvUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/csv,text/plain,application/csv,*/*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
      });
      
      console.log('[ImportProcessor] CSV Response Status:', response.status, response.statusText);
      
      if (!response.ok) {
        throw new Error(`Failed to download CSV: ${response.status} ${response.statusText}. URL: ${csvUrl}`);
      }
      
      fileContent = await response.text();
      console.log('[ImportProcessor] Downloaded CSV, size:', fileContent.length, 'bytes');
    }
    
    // Parse CSV
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true, // Allow rows with variable column counts
      relax_quotes: true, // Allow malformed quotes
    });
    
    console.log('[ImportProcessor] Parsed CSV records:', records.length);

    return records;
  }

  private async processXMLFeed(connectionConfigJson: string): Promise<any[]> {
    let xmlUrl: string;
    
    // Support both plain URL string and JSON format for backwards compatibility
    try {
      const config = JSON.parse(connectionConfigJson);
      xmlUrl = config.url;
    } catch (e) {
      // If it's not valid JSON, treat it as a plain URL
      xmlUrl = connectionConfigJson.trim();
    }
    
    if (!xmlUrl) {
      throw new Error('XML configuration must include a URL');
    }
    
    console.log('[ImportProcessor] Fetching XML from:', xmlUrl);
    
    // Download XML from URL
    const response = await fetch(xmlUrl);
    
    console.log('[ImportProcessor] XML Response Status:', response.status, response.statusText);
    
    if (!response.ok) {
      throw new Error(`Failed to download XML: ${response.status} ${response.statusText}. URL: ${xmlUrl}`);
    }

    const fileContent = await response.text();
    console.log('[ImportProcessor] Downloaded XML, size:', fileContent.length, 'bytes');
    
    // Parse XML
    return new Promise((resolve, reject) => {
      parseString(fileContent, { explicitArray: false, trim: true, normalize: true }, (err, result) => {
        if (err) {
          reject(new Error(`XML parsing failed: ${err.message}`));
          return;
        }
        
        console.log('[ImportProcessor] Parsed XML successfully');
        
        // DEBUG: Log the top-level structure to understand the XML format
        console.log('[ImportProcessor] XML root keys:', Object.keys(result));
        if (result && Object.keys(result).length > 0) {
          const firstKey = Object.keys(result)[0];
          if (result[firstKey] && typeof result[firstKey] === 'object') {
            console.log(`[ImportProcessor] Structure under '${firstKey}':`, Object.keys(result[firstKey]));
            
            // Log deeper structure
            const secondKeys = Object.keys(result[firstKey]);
            for (const secondKey of secondKeys.slice(0, 5)) {  // Just first 5 keys
              const value = result[firstKey][secondKey];
              if (Array.isArray(value)) {
                console.log(`[ImportProcessor]   ${firstKey}.${secondKey} is an ARRAY with ${value.length} items`);
              } else if (value && typeof value === 'object') {
                console.log(`[ImportProcessor]   ${firstKey}.${secondKey} is an object with keys:`, Object.keys(value).slice(0, 10));
              }
            }
          }
        }
        
        // Try to find the array of vehicle records in the XML structure
        // Common patterns: <vehicles><vehicle>..., <inventory><item>..., <items><item>...
        let records: any[] = [];
        
        // Check for <account><locations><location><units><unit> structure (RV OneData feeds)
        if (result.account && result.account.locations && result.account.locations.location) {
          const locations = Array.isArray(result.account.locations.location) 
            ? result.account.locations.location 
            : [result.account.locations.location];
          
          console.log(`[ImportProcessor] Found ${locations.length} locations in account structure`);
          
          for (const location of locations) {
            if (location.units && location.units.unit) {
              const units = Array.isArray(location.units.unit) ? location.units.unit : [location.units.unit];
              console.log(`[ImportProcessor]   Location has ${units.length} units`);
              
              // Extract location-level fields (exclude the units container)
              const locationFields: any = {};
              for (const key in location) {
                if (key !== 'units') {
                  locationFields[`Location_${key}`] = location[key];
                }
              }
              
              // Merge location fields into each unit
              const unitsWithLocationInfo = units.map((unit: any) => ({
                ...locationFields,
                ...unit
              }));
              
              records.push(...unitsWithLocationInfo);
            }
          }
          
          console.log(`[ImportProcessor] Total units from all locations: ${records.length}`);
        }
        // Check for <Inventory><Dealer><Units><Unit> structure (e.g., NetSource Media feeds)
        // Handle multiple dealers - each dealer has their own Units
        else if (result.Inventory && result.Inventory.Dealer) {
          const dealers = Array.isArray(result.Inventory.Dealer) ? result.Inventory.Dealer : [result.Inventory.Dealer];
          
          for (const dealer of dealers) {
            if (dealer.Units && dealer.Units.Unit) {
              const units = Array.isArray(dealer.Units.Unit) ? dealer.Units.Unit : [dealer.Units.Unit];
              
              // Extract dealer-level fields (exclude the Units container)
              const dealerFields: any = {};
              for (const key in dealer) {
                if (key !== 'Units') {
                  dealerFields[`Dealer_${key}`] = dealer[key];
                }
              }
              
              // Merge dealer fields into each unit
              const unitsWithDealerInfo = units.map((unit: any) => ({
                ...dealerFields,
                ...unit
              }));
              
              records.push(...unitsWithDealerInfo);
            }
          }
        }
        // Check for common patterns
        else if (result.vehicles && result.vehicles.vehicle) {
          records = Array.isArray(result.vehicles.vehicle) ? result.vehicles.vehicle : [result.vehicles.vehicle];
        } else if (result.inventory && result.inventory.item) {
          records = Array.isArray(result.inventory.item) ? result.inventory.item : [result.inventory.item];
        } else if (result.inventory && result.inventory.vehicle) {
          records = Array.isArray(result.inventory.vehicle) ? result.inventory.vehicle : [result.inventory.vehicle];
        } else if (result.inventory && result.inventory.listings && result.inventory.listings.listing) {
          // DX1 feed structure: <inventory><listings><listing>
          records = Array.isArray(result.inventory.listings.listing) ? result.inventory.listings.listing : [result.inventory.listings.listing];
          console.log(`[ImportProcessor] Found DX1 inventory.listings.listing structure with ${records.length} listings`);
        } else if (result.items && result.items.item) {
          records = Array.isArray(result.items.item) ? result.items.item : [result.items.item];
        } else if (result.feed && result.feed.entry) {
          records = Array.isArray(result.feed.entry) ? result.feed.entry : [result.feed.entry];
        } else {
          // Try to find the first array in the root by traversing structure
          const keys = Object.keys(result);
          for (const key of keys) {
            if (result[key] && typeof result[key] === 'object') {
              const subKeys = Object.keys(result[key]);
              for (const subKey of subKeys) {
                if (Array.isArray(result[key][subKey])) {
                  records = result[key][subKey];
                  break;
                } else if (typeof result[key][subKey] === 'object') {
                  // Check one level deeper for arrays
                  const deepKeys = Object.keys(result[key][subKey]);
                  for (const deepKey of deepKeys) {
                    if (Array.isArray(result[key][subKey][deepKey])) {
                      records = result[key][subKey][deepKey];
                      break;
                    }
                  }
                  if (records.length > 0) break;
                  
                  // If still nothing, treat as single item
                  if (records.length === 0) {
                    records = [result[key][subKey]];
                    break;
                  }
                }
              }
              if (records.length > 0) break;
            }
          }
        }
        
        // Flatten nested XML structures to simple key-value pairs
        records = records.map(record => {
          const flattened: any = {};
          const flatten = (obj: any, prefix = '') => {
            for (const key in obj) {
              if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
                // Flatten nested objects
                flatten(obj[key], prefix ? `${prefix}_${key}` : key);
              } else if (Array.isArray(obj[key])) {
                // Handle arrays - extract values from xml2js objects
                const finalKey = prefix ? `${prefix}_${key}` : key;
                flattened[finalKey] = obj[key].map((item: any) => {
                  // xml2js creates objects like { _: "value", $: { attr: "val" } }
                  // Extract the actual value from the _ property
                  if (typeof item === 'object' && item !== null) {
                    if ('_' in item) {
                      return item._;
                    }
                    // For image URLs and other objects, look for common URL properties
                    if ('url' in item) {
                      return item.url;
                    }
                    if ('href' in item) {
                      return item.href;
                    }
                    if ('src' in item) {
                      return item.src;
                    }
                    // If it's an object with a single property, extract that property's value
                    const keys = Object.keys(item);
                    if (keys.length === 1 && typeof item[keys[0]] === 'string') {
                      return item[keys[0]];
                    }
                    // Otherwise, stringify the object
                    return JSON.stringify(item);
                  }
                  return item;
                });
              } else {
                // Keep simple values
                const finalKey = prefix ? `${prefix}_${key}` : key;
                flattened[finalKey] = obj[key];
              }
            }
          };
          flatten(record);
          return flattened;
        });
        
        console.log('[ImportProcessor] Extracted', records.length, 'records from XML');
        resolve(records);
      });
    });
  }

  private async processJSONFeed(connectionConfigJson: string): Promise<any[]> {
    let jsonUrl: string;
    let headers: Record<string, string> = {};
    
    // Support both plain URL string and JSON format for backwards compatibility
    try {
      const config = JSON.parse(connectionConfigJson);
      jsonUrl = config.url;
      headers = config.headers || {};
    } catch (e) {
      // If it's not valid JSON, treat it as a plain URL
      jsonUrl = connectionConfigJson.trim();
    }
    
    if (!jsonUrl) {
      throw new Error('JSON configuration must include a URL');
    }
    
    console.log('[ImportProcessor] Fetching JSON from:', jsonUrl);
    
    // Download JSON from URL
    const response = await fetch(jsonUrl, {
      headers: {
        'Accept': 'application/json',
        ...headers,
      },
    });
    
    console.log('[ImportProcessor] JSON Response Status:', response.status, response.statusText);
    
    if (!response.ok) {
      throw new Error(`Failed to download JSON: ${response.status} ${response.statusText}. URL: ${jsonUrl}`);
    }

    const fileContent = await response.text();
    console.log('[ImportProcessor] Downloaded JSON, size:', fileContent.length, 'bytes');
    
    // Parse JSON
    let data: any;
    try {
      data = JSON.parse(fileContent);
    } catch (e) {
      throw new Error(`JSON parsing failed: ${(e as Error).message}`);
    }
    
    console.log('[ImportProcessor] Parsed JSON successfully');
    
    // Extract records from common JSON structures
    let records: any[] = [];
    
    // If it's already an array, use it directly
    if (Array.isArray(data)) {
      records = data;
    }
    // Check for common patterns: { vehicles: [...] }, { items: [...] }, { data: [...] }, { inventory: [...] }
    else if (data.vehicles && Array.isArray(data.vehicles)) {
      records = data.vehicles;
    } else if (data.items && Array.isArray(data.items)) {
      records = data.items;
    } else if (data.data && Array.isArray(data.data)) {
      records = data.data;
    } else if (data.inventory && Array.isArray(data.inventory)) {
      records = data.inventory;
    } else if (data.listings && Array.isArray(data.listings)) {
      records = data.listings;
    } else if (data.results && Array.isArray(data.results)) {
      records = data.results;
    } else {
      // Try to find the first array property in the root object
      for (const key of Object.keys(data)) {
        if (Array.isArray(data[key])) {
          console.log(`[ImportProcessor] Found array in property "${key}" with ${data[key].length} items`);
          records = data[key];
          break;
        }
      }
      
      // If still no array found, treat the whole object as a single record
      if (records.length === 0 && typeof data === 'object') {
        console.log('[ImportProcessor] No array found, treating as single record');
        records = [data];
      }
    }
    
    // Flatten nested objects to simple key-value pairs (similar to XML processing)
    records = records.map(record => {
      const flattened: any = {};
      const flatten = (obj: any, prefix = '') => {
        for (const key in obj) {
          const value = obj[key];
          const finalKey = prefix ? `${prefix}_${key}` : key;
          
          if (value === null || value === undefined) {
            flattened[finalKey] = null;
          } else if (Array.isArray(value)) {
            // Keep arrays as-is (e.g., for images)
            flattened[finalKey] = value;
          } else if (typeof value === 'object') {
            // Flatten nested objects
            flatten(value, finalKey);
          } else {
            // Keep simple values
            flattened[finalKey] = value;
          }
        }
      };
      flatten(record);
      return flattened;
    });
    
    console.log('[ImportProcessor] Extracted', records.length, 'records from JSON');
    return records;
  }

  private async processAPIFeed(connectionConfigJson: string | object): Promise<any[]> {
    // Handle both string and object input
    const config = typeof connectionConfigJson === 'string' 
      ? JSON.parse(connectionConfigJson) 
      : connectionConfigJson;
    
    // Support both 'url' and 'endpoint' for backwards compatibility
    let apiUrl = config.url || config.endpoint;
    
    if (!apiUrl) {
      throw new Error('API configuration must include a "url" field');
    }
    
    // Decode HTML entities that might be in the URL (e.g., &amp; -> &)
    apiUrl = apiUrl
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    
    console.log('[ImportProcessor] Fetching API feed from:', apiUrl);
    
    // Build headers with default User-Agent (some APIs require it)
    const headers: Record<string, string> = { 
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      ...(config.headers || {}) 
    };
    
    // Add Basic Auth if username/password provided
    if (config.username && config.password) {
      const credentials = Buffer.from(`${config.username}:${config.password}`).toString('base64');
      headers['Authorization'] = `Basic ${credentials}`;
      console.log('[ImportProcessor] Using Basic Auth for API request');
    }
    
    // Make API request with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout
    
    let response: Response;
    try {
      response = await fetch(apiUrl, {
        method: config.method || 'GET',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      console.error('[ImportProcessor] API fetch error:', fetchError.message || fetchError);
      if (fetchError.name === 'AbortError') {
        throw new Error(`API request timed out after 60 seconds. URL: ${apiUrl}`);
      }
      throw new Error(`API request failed: ${fetchError.message || 'Network error'}. URL: ${apiUrl}`);
    }

    console.log('[ImportProcessor] API Response Status:', response.status, response.statusText);

    if (!response.ok) {
      // Get error details if available
      const errorText = await response.text().catch(() => 'No error details available');
      throw new Error(`API request failed: ${response.status} ${response.statusText}. URL: ${apiUrl.substring(0, 100)}... Details: ${errorText.substring(0, 200)}`);
    }

    // Check content type to determine if it's JSON or CSV
    const contentType = response.headers.get('content-type') || '';
    
    if (contentType.includes('text/csv') || contentType.includes('text/plain') || apiUrl.includes('format=csv')) {
      // Parse as CSV
      const fileContent = await response.text();
      console.log('[ImportProcessor] Parsing CSV response, size:', fileContent.length, 'bytes');
      const records = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true, // Allow rows with variable column counts
        relax_quotes: true, // Allow malformed quotes
      });
      console.log('[ImportProcessor] Parsed CSV records:', records.length);
      return records;
    } else {
      // Parse as JSON
      const data = await response.json();
      console.log('[ImportProcessor] Parsed JSON response');
      // Assume API returns an array of records
      return Array.isArray(data) ? data : data.vehicles || data.items || [];
    }
  }

  // Build vehicle object from record (no database operations)
  private async buildVehicleFromRecord(
    record: any, 
    dealerId: string, 
    columnMappings: any[],
    feedConfig: any
  ): Promise<{ vehicle: InsertVehicle; extendedAttributes: Array<{ attributeName: string; value: any }> }> {
    // Build core vehicle data and extended attributes
    const mappedData: any = {};
    const imageUrls: string[] = []; // Collect all image URLs from multiple columns
    const extendedAttributes: Array<{ attributeName: string; value: any }> = [];
    
    for (const mapping of columnMappings) {
      // Skip ignored columns or unmapped columns (null/empty target field)
      if (!mapping.targetField || mapping.targetField === '__IGNORE__') continue;
      
      const sourceValue = record[mapping.sourceColumn];
      
      if (sourceValue === undefined || sourceValue === null) continue;
      
      let transformedValue = sourceValue;
      
      // Apply transformations
      switch (mapping.transformationType) {
        case 'to_integer':
          // Try to parse as integer, with smart handling for common formats
          const intStr = String(sourceValue).trim();
          // Check if it looks like feet/inches format (e.g., "18'2"" or "18' 2\"")
          if (/^\d+['′]\s*\d*["″]?$/.test(intStr)) {
            // Parse feet and inches, convert to total inches
            const match = intStr.match(/^(\d+)['′]\s*(\d*)["″]?$/);
            if (match) {
              const feet = parseInt(match[1]);
              const inches = match[2] ? parseInt(match[2]) : 0;
              transformedValue = feet * 12 + inches;
            } else {
              transformedValue = null;
            }
          } else {
            // Standard integer parsing - remove any non-numeric characters except minus
            const cleanStr = intStr.replace(/[^\d-]/g, '');
            transformedValue = parseInt(cleanStr);
            if (isNaN(transformedValue)) transformedValue = null;
          }
          break;
        case 'to_decimal':
          transformedValue = parseFloat(String(sourceValue));
          if (isNaN(transformedValue)) transformedValue = null;
          break;
        case 'split_comma':
          // Use robust delimiter parser: handles pipe, semicolon, newline, tab, comma
          transformedValue = parseDelimitedString(String(sourceValue));
          break;
        case 'to_bullet_list':
          // Split by any delimiter and format as bullet list
          const items = parseDelimitedString(String(sourceValue));
          transformedValue = items.length > 0 ? items.map(item => `• ${item}`).join('\n') : null;
          break;
        case 'to_boolean':
          transformedValue = ['true', '1', 'yes', 'y'].includes(String(sourceValue).toLowerCase());
          break;
        default:
          transformedValue = sourceValue;
      }
      
      // Check if this is an extended attribute (custom field)
      if (mapping.targetField.startsWith('ext:')) {
        // Extended attribute - extract the attribute name
        const attributeName = mapping.targetField.substring(4); // Remove "ext:" prefix
        extendedAttributes.push({
          attributeName,
          value: transformedValue
        });
      } else if (mapping.targetField === 'imageUrls') {
        // Special handling for imageUrls: collect from multiple columns and split if needed
        // Uses robust delimiter parser to handle pipe, semicolon, newline, tab, comma
        if (transformedValue) {
          const parsedUrls = ensureImageUrls(transformedValue);
          const validUrls = parsedUrls.filter(url => isValidImageUrl(url));
          imageUrls.push(...validUrls);
        }
      } else {
        // Core field mapping
        mappedData[mapping.targetField] = transformedValue;
      }
    }
    
    // If imageUrls were collected, add them to mappedData
    if (imageUrls.length > 0) {
      mappedData.imageUrls = imageUrls;
    }
    
    // Ensure required fields with defaults
    const year = mappedData.year || new Date().getFullYear();
    const make = mappedData.make || '';
    const model = mappedData.model || '';
    const type = mappedData.type || 'RV';
    
    // Determine vertical: Use mapped vertical -> feedConfig vertical -> default 'rv'
    let vertical = normalizeVertical(mappedData.vertical);
    if (!vertical) {
      vertical = normalizeVertical(feedConfig.vertical);
    }
    if (!vertical) {
      vertical = 'rv'; // Final fallback
    }
    
    // Validate vertical is one of the allowed values
    const validVerticals = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];
    if (!validVerticals.includes(vertical)) {
      console.warn(`[ImportProcessor] Invalid vertical "${vertical}" for vehicle ${mappedData.stockNumber || 'unknown'}, defaulting to 'rv'`);
      vertical = 'rv';
    }
    
    // Build title from available data, filtering out empty values
    const titleParts = [year, make, model].filter(part => part && String(part).trim());
    const title = mappedData.title || titleParts.join(' ').trim();
    
    // Normalize type, make, model using fuzzy matching and auto-learning
    const normalizedTypeId = await normalizationService.normalizeType(type, vertical);
    const normalizedMakeId = await normalizationService.normalizeMake(make, vertical);
    const normalizedModelId = normalizedMakeId ? await normalizationService.normalizeModel(model, normalizedMakeId, vertical) : null;
    
    // Normalize floorplan/trim if present (check floorplan first, then trim as fallback)
    const floorplan = mappedData.floorplan || mappedData.trim || null;
    const normalizedFloorplanId = normalizedModelId && floorplan && vertical === 'rv'
      ? await normalizationService.normalizeFloorplan(floorplan, normalizedModelId)
      : null;
    
    // Build base vehicle object
    const vehicle: any = {
      dealerId,
      feedConfigId: feedConfig.id, // Track which feed imported this vehicle
      vertical, // Use the detected/normalized vertical
      title,
      year,
      make,
      model,
      type,
      condition: (mappedData.condition || 'used').toLowerCase(),
      
      // Set vertical-specific normalized IDs based on actual vertical
      ...(vertical === 'rv' && {
        rvTypeId: normalizedTypeId,
        rvMakeId: normalizedMakeId,
        rvModelId: normalizedModelId,
        rvFloorplanId: normalizedFloorplanId,
      }),
      ...(vertical === 'boat' && {
        boatTypeId: normalizedTypeId,
        boatMakeId: normalizedMakeId,
        boatModelId: normalizedModelId,
      }),
      ...(vertical === 'cycle' && {
        cycleTypeId: normalizedTypeId,
        cycleMakeId: normalizedMakeId,
        cycleModelId: normalizedModelId,
      }),
      ...(vertical === 'atv' && {
        atvTypeId: normalizedTypeId,
        atvMakeId: normalizedMakeId,
        atvModelId: normalizedModelId,
      }),
      ...(vertical === 'auto' && {
        autoTypeId: normalizedTypeId,
        autoMakeId: normalizedMakeId,
        autoModelId: normalizedModelId,
      }),
      ...(vertical === 'snowmobile' && {
        snowmobileTypeId: normalizedTypeId,
        snowmobileMakeId: normalizedMakeId,
        snowmobileModelId: normalizedModelId,
      }),
      mileage: mappedData.mileage || 0,
      location: mappedData.location || '',
      description: mappedData.description || null,
      features: Array.isArray(mappedData.features) ? mappedData.features : [],
      imageUrls: Array.isArray(mappedData.imageUrls) && mappedData.imageUrls.length > 0 
        ? mappedData.imageUrls 
        : ['https://via.placeholder.com/800x600?text=No+Image'],
      featured: false,
      homeDelivery: false,
      views: 0,
      saves: 0,
      
      // Identification fields (critical for deduplication!)
      stockNumber: mappedData.stockNumber || null,
      vin: mappedData.vin || null,
      modelCode: mappedData.modelCode || null,
      trim: mappedData.trim || null,
      
      // Pricing (ONLY TWO FIELDS)
      retailPrice: mappedData.retailPrice || null,
      advertisedPrice: mappedData.advertisedPrice || null,
      
      // Dimensions
      // Auto-detect and convert length: if value > 100, assume inches and convert to feet
      length: (() => {
        if (!mappedData.length) return null;
        const rawLength = parseFloat(mappedData.length);
        if (isNaN(rawLength)) return null;
        
        // If length > 100, it's likely in inches (e.g., 240" = 20ft)
        // Convert to feet and round to 1 decimal place
        if (rawLength > 100) {
          return Math.round((rawLength / 12) * 10) / 10;
        }
        
        // Otherwise assume it's already in feet
        return Math.round(rawLength * 10) / 10;
      })(),
      width: mappedData.width || null,
      interiorHeight: mappedData.interiorHeight || null,
      exteriorHeight: mappedData.exteriorHeight || null,
      seatHeight: mappedData.seatHeight || null,
      groundClearance: mappedData.groundClearance || null,
      wheelbase: mappedData.wheelbase || null,
      weight: mappedData.weight || null,
      
      // Capacity & Performance
      sleeps: mappedData.sleeps || null,
      seats: mappedData.seats || null,
      doors: mappedData.doors || null,
      horsepower: mappedData.horsepower || null,
      engineCC: mappedData.engineCC || null,
      engineDescription: mappedData.engineDescription || null,
      engineType: mappedData.engineType || null,
      starter: mappedData.starter || null,
      
      // Fuel & Economy
      fuelType: mappedData.fuelType || null,
      mpgCity: mappedData.mpgCity || null,
      mpgHighway: mappedData.mpgHighway || null,
      
      // Transmission & Drivetrain
      engine: mappedData.engine || null,
      transmission: mappedData.transmission || null,
      driveTrain: mappedData.driveTrain || null,
      
      // Exterior/Interior
      exteriorColor: mappedData.exteriorColor || null,
      interiorColor: mappedData.interiorColor || null,
      
      // Features & Highlights
      optionalFeatures: Array.isArray(mappedData.optionalFeatures) ? mappedData.optionalFeatures : null,
      standardFeatures: Array.isArray(mappedData.standardFeatures) ? mappedData.standardFeatures : null,
      carfaxHighlights: Array.isArray(mappedData.carfaxHighlights) ? mappedData.carfaxHighlights : null,
      
      // Media
      videoLink: mappedData.videoLink || null,
      videoEmbedCode: mappedData.videoEmbedCode || null,
      inventoryUrl: mappedData.inventoryUrl || null,
      
      // Additional Info
      inventorySince: mappedData.inventorySince ? this.parseDate(mappedData.inventorySince) : null,
      oemCertified: mappedData.oemCertified || false,
    };

    return { vehicle, extendedAttributes };
  }

  // Fallback method for backward compatibility (unused if mappings exist)
  private async importVehicleRecord(record: any, dealerId: string): Promise<void> {
    // Map CSV columns to vehicle fields
    // This is a basic mapping - DEPRECATED: Use column mappings instead
    
    // Parse required fields with defaults if missing
    const year = record.year ? parseInt(record.year) : new Date().getFullYear();
    const make = record.make || record.Make || '';
    const model = record.model || record.Model || '';
    const type = record.type || record.Type || record.body_type || record.bodyType || record.BodyType || 'RV';
    const mileage = record.mileage ? parseInt(record.mileage) : 0;
    const advertisedPrice = record.price || record.advertisedPrice || record.salePrice ? parseFloat(record.price || record.advertisedPrice || record.salePrice).toFixed(2) : undefined;
    const imageUrls = this.parseImageUrls(record);
    
    // Generate title from available data, filtering out empty values
    const titleParts = [year, make, model].filter(part => part && String(part).trim());
    const title = titleParts.join(' ').trim();
    
    const vehicle: InsertVehicle = {
      dealerId,
      title,
      year,
      make,
      model,
      type,
      condition: (record.condition || record.Condition || 'used').toLowerCase(),
      advertisedPrice,
      mileage,
      location: record.location || record.Location || record.city || '',
      description: record.description || record.Description || null,
      features: this.parseFeatures(record),
      imageUrls: imageUrls.length > 0 ? imageUrls : ['https://via.placeholder.com/800x600?text=No+Image'],
      featured: false,
      homeDelivery: false,
      views: 0,
      saves: 0,
      length: record.length ? parseInt(record.length) : null,
      sleeps: record.sleeps ? parseInt(record.sleeps) : null,
      fuelType: record.fuel_type || record.fuelType || record.FuelType || null,
      engine: record.engine || record.Engine || null,
      transmission: record.transmission || record.Transmission || null,
    };

    // Create or update vehicle (deduplicate)
    await this.storage.upsertVehicle(dealerId, vehicle);
  }

  private parseImageUrls(record: any): string[] {
    const imageField = record.images || record.image_urls || record.ImageUrls || record.Photos || '';
    
    if (!imageField) return [];
    
    // Use robust delimiter parser: handles pipe, semicolon, newline, tab, comma
    const urls = ensureImageUrls(imageField);
    // Filter out non-image URLs (YouTube, videos, etc.)
    return filterValidImageUrls(urls);
  }

  private parseFeatures(record: any): string[] {
    const featuresField = record.features || record.Features || '';
    
    if (!featuresField) return [];
    
    // Use robust delimiter parser: handles pipe, semicolon, newline, tab, comma
    let features: string[] = ensureFeatures(featuresField);
    
    // Normalize JSON-formatted specification data
    // Pattern: {"specification-name":"Name"} or "specification-value":"Value"}
    return features.map(feature => {
      if (typeof feature === 'string' && (feature.includes('"specification-name"') || feature.includes('"specification-value"'))) {
        try {
          // Try to parse as JSON object
          const jsonMatch = feature.match(/\{[^}]+\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (parsed['specification-name'] && parsed['specification-value']) {
              // Both name and value - format as "Name: Value"
              return `${parsed['specification-name']}: ${parsed['specification-value']}`;
            } else if (parsed['specification-name']) {
              return parsed['specification-name'];
            } else if (parsed['specification-value']) {
              return parsed['specification-value'];
            }
          }
        } catch (e) {
          // If JSON parsing fails, try to extract the value using regex
          const nameMatch = feature.match(/"specification-name"\s*:\s*"([^"]+)"/);
          const valueMatch = feature.match(/"specification-value"\s*:\s*"([^"]+)"/);
          
          if (nameMatch && valueMatch) {
            // Both name and value - format as "Name: Value"
            return `${nameMatch[1]}: ${valueMatch[1]}`;
          } else if (nameMatch) {
            return nameMatch[1];
          } else if (valueMatch) {
            return valueMatch[1];
          }
        }
      }
      return feature;
    }).filter(feature => feature && feature.length > 0);
  }

  private parseDate(value: any): Date | null {
    if (!value) return null;
    
    // If already a Date object, return it
    if (value instanceof Date) return value;
    
    // Try to parse string dates
    if (typeof value === 'string') {
      const date = new Date(value);
      // Check if valid date
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
    
    return null;
  }
}
