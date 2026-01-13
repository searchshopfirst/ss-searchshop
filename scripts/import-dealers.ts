import XLSX from 'xlsx';
import { db } from '../server/db.js';
import { dealers } from '../shared/schema.js';

// Shop type ID mapping
const SHOP_TYPE_MAP: Record<number, string> = {
  1: 'Boat',
  2: 'Auto',
  3: 'RV',
  4: 'ATV',
  6: 'Cycle',
  7: 'Powersports',
  8: 'Auto',
};

// Helper to convert "NULL" strings to actual null
function parseNull(value: any): any {
  if (value === 'NULL' || value === null || value === undefined) {
    return null;
  }
  return value;
}

// Helper to parse shop types from comma-separated IDs
function parseShopTypes(shopTypeId: any): string[] | null {
  if (!shopTypeId) return null;
  
  const ids = String(shopTypeId)
    .split(',')
    .map(id => id.trim())
    .filter(id => id && id !== 'NULL');
  
  const types = ids
    .map(id => SHOP_TYPE_MAP[parseInt(id)])
    .filter(Boolean);
  
  return types.length > 0 ? Array.from(new Set(types)) : null;
}

// Helper to parse dealer files JSON and separate images from videos
function parseDealerFiles(dealerFiles: any): { images: string[] | null; video: string | null } {
  if (!dealerFiles || dealerFiles === 'NULL') {
    return { images: null, video: null };
  }
  
  try {
    const files = JSON.parse(dealerFiles);
    if (!Array.isArray(files) || files.length === 0) {
      return { images: null, video: null };
    }
    
    const images: string[] = [];
    let video: string | null = null;
    
    files.forEach((file: string) => {
      if (file.endsWith('.mp4') || file.endsWith('.mov') || file.endsWith('.avi')) {
        video = file;
      } else {
        images.push(file);
      }
    });
    
    return {
      images: images.length > 0 ? images : null,
      video,
    };
  } catch (e) {
    return { images: null, video: null };
  }
}

// Helper to ensure email is valid or null
function parseEmail(email: any): string | null {
  const cleaned = parseNull(email);
  if (!cleaned || typeof cleaned !== 'string') return null;
  if (cleaned.includes('@')) return cleaned;
  return null;
}

// Helper to parse rating
function parseRating(rating: any): string | null {
  const value = parseNull(rating);
  if (!value) return null;
  
  const num = parseFloat(String(value));
  if (isNaN(num)) return null;
  
  // Normalize to 0-5 scale
  if (num > 5) return '5.00';
  if (num < 0) return '0.00';
  
  return num.toFixed(2);
}

// Helper to parse latitude/longitude safely
function parseCoordinate(coord: any): string | null {
  const value = parseNull(coord);
  if (!value) return null;
  
  // Clean up the value - remove trailing commas, spaces, etc.
  const cleaned = String(value).trim().replace(/,+$/, '');
  const num = parseFloat(cleaned);
  
  if (isNaN(num)) return null;
  
  // Validate range (latitude: -90 to 90, longitude: -180 to 180)
  // We'll be lenient and just check it's a reasonable number
  if (num < -180 || num > 180) return null;
  
  return cleaned;
}

async function importDealers() {
  console.log('Starting dealer import...');
  
  // Read Excel file
  const workbook = XLSX.readFile('attached_assets/dealer_profiles_1761569496995.xlsx');
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(worksheet);
  
  console.log(`Found ${data.length} dealer records`);
  
  // Get existing UUIDs to skip already-imported dealers
  const existing = await db.select({ originalUuid: dealers.originalUuid }).from(dealers);
  const existingUuids = new Set(existing.map(d => d.originalUuid).filter(Boolean));
  console.log(`Found ${existingUuids.size} already imported dealers`);
  
  let imported = 0;
  let skipped = 0;
  let errors = 0;
  
  for (const row of data as any[]) {
    try {
      // Skip if already imported
      if (row.uuid && existingUuids.has(row.uuid)) {
        skipped++;
        continue;
      }
      const { images, video } = parseDealerFiles(row.dealer_files);
      
      const dealerData = {
        originalUuid: parseNull(row.uuid),
        status: row.status === 'active' ? 'active' : 'inactive',
        
        // Basic Information
        name: row.corporate_name || 'Unknown Dealer',
        description: parseNull(row.dealer_description),
        shopTypes: parseShopTypes(row.shop_type_id),
        website: parseNull(row.website_address),
        operatingHours: parseNull(row.operating_hours),
        logoUrl: parseNull(row.__EMPTY), // Column N
        dealerImageUrls: images,
        dealerVideoUrl: video,
        
        // Contact Information
        mainEmail: parseEmail(row.corporate_email),
        partsEmail: parseEmail(row.parts_email),
        serviceEmail: parseEmail(row.service_email),
        salesEmail: parseEmail(row.sales_email),
        customerServiceEmail: parseEmail(row.customer_service_email),
        mainPhone: parseNull(row.corporate_phone),
        partsPhone: parseNull(row.parts_phone),
        servicePhone: parseNull(row.service_phone),
        salesPhone: parseNull(row.sales_phone),
        customerServicePhone: parseNull(row.customer_service_phone),
        
        // Lead Routing
        leadRoutingContactDealer: parseNull(row.contact_dealer),
        leadRoutingRequestInfo: parseNull(row.request_info),
        leadRoutingBuildMyDeal: parseNull(row.start_purchase),
        leadRoutingPreQualify: parseNull(row.pre_qualify),
        leadRoutingGetMyOffer: parseNull(row.get_your_offer),
        leadRoutingAdfxml: parseNull(row.leads_adfxml),
        
        // Location
        address: row.corporate_address || 'Unknown',
        city: row.corporate_city || 'Unknown',
        state: row.corporate_state || 'Unknown',
        zipcode: String(row.corporate_zipcode || '00000'),
        latitude: parseCoordinate(row.latitude),
        longitude: parseCoordinate(row.longitude),
        
        // Review Sites
        reviewUrlGoogle: parseNull(row.google_review_uri),
        reviewUrlYelp: null,
        reviewUrlFacebook: null,
        reviewUrlBbb: null,
        reviewUrlDealerrater: null,
        
        // Legacy fields (required)
        phone: parseNull(row.corporate_phone) || parseNull(row.sales_phone) || 'N/A',
        email: parseEmail(row.corporate_email) || parseEmail(row.sales_email) || 'noemail@example.com',
        rating: parseRating(row.google_review_rating) || parseRating(row.review_count) || '0.00',
        reviewCount: parseInt(String(row.count_review || 0)) || 0,
      };
      
      await db.insert(dealers).values(dealerData);
      imported++;
      
      if (imported % 1000 === 0) {
        console.log(`Imported ${imported}/${data.length} dealers...`);
      }
    } catch (error) {
      errors++;
      console.error(`Error importing dealer ${row.corporate_name}:`, error);
      
      if (errors > 100) {
        console.error('Too many errors, stopping import');
        break;
      }
    }
  }
  
  console.log(`\nImport complete!`);
  console.log(`Successfully imported: ${imported}`);
  console.log(`Skipped (already imported): ${skipped}`);
  console.log(`Errors: ${errors}`);
}

// Run import
importDealers()
  .then(() => {
    console.log('Import finished');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Import failed:', error);
    process.exit(1);
  });
