import * as ftp from 'basic-ftp';
import { parse } from 'csv-parse/sync';
import { parseString } from 'xml2js';
import { Writable } from 'stream';

interface FTPConfig {
  host: string;
  username: string;
  password: string;
  folder: string;
  transferMode: string;
  fileName?: string;
}

interface CSVConfig {
  url?: string;
  filePath?: string;
  uploadedFile?: string;
  fileName?: string;
}

interface XMLConfig {
  url: string;
}

interface JSONConfig {
  url: string;
  dataPath?: string;
}

interface APIConfig {
  url: string;
  method?: string;
  headers?: Record<string, string>;
}

export async function processFTPFeed(connectionConfigJson: string): Promise<any[]> {
  const config: FTPConfig = JSON.parse(connectionConfigJson);
  const client = new ftp.Client();
  client.ftp.verbose = false;

  try {
    console.log(`[FeedSource] Connecting to FTP: ${config.host}`);
    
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

    if (config.folder) {
      try {
        await client.cd(config.folder);
      } catch (error) {
        throw new Error(`FTP folder not found (${config.folder}): ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    const fileList = await client.list();
    
    let targetFile = config.fileName 
      ? fileList.find(file => file.name === config.fileName)
      : fileList.find(file => 
          file.name.toLowerCase().endsWith('.csv') || 
          file.name.toLowerCase().endsWith('.txt')
        );

    if (!targetFile) {
      throw new Error(`No CSV file found in FTP directory${config.fileName ? ` (looking for: ${config.fileName})` : ''}`);
    }

    console.log(`[FeedSource] Downloading FTP file: ${targetFile.name}`);

    const chunks: Buffer[] = [];
    const writableStream = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        chunks.push(chunk);
        callback();
      }
    });

    try {
      await client.downloadTo(writableStream, targetFile.name);
    } catch (error) {
      throw new Error(`FTP download failed (${targetFile.name}): ${error instanceof Error ? error.message : String(error)}`);
    }

    const fileContent = Buffer.concat(chunks).toString('utf-8');
    console.log(`[FeedSource] Downloaded FTP file, size: ${fileContent.length} bytes`);
    
    try {
      const records = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
        relax_quotes: true,
      });
      console.log(`[FeedSource] Parsed ${records.length} records from FTP CSV`);
      return records;
    } catch (error) {
      throw new Error(`CSV parsing failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  } finally {
    client.close();
  }
}

export async function processCSVFeed(connectionConfigJson: string): Promise<any[]> {
  console.log('[FeedSource] processCSVFeed called');
  let fileContent: string;
  
  try {
    const config: CSVConfig = JSON.parse(connectionConfigJson);
    
    if (config.url) {
      const csvUrl = config.url;
      console.log('[FeedSource] Fetching CSV from:', csvUrl);
      
      const response = await fetch(csvUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/csv,text/plain,application/csv,*/*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
      });
      
      console.log('[FeedSource] CSV Response Status:', response.status, response.statusText);
      
      if (!response.ok) {
        throw new Error(`Failed to download CSV: ${response.status} ${response.statusText}. URL: ${csvUrl}`);
      }
      
      fileContent = await response.text();
      console.log('[FeedSource] Downloaded CSV, size:', fileContent.length, 'bytes');
    } else {
      throw new Error('CSV configuration must include a URL');
    }
  } catch (e) {
    if (e instanceof SyntaxError) {
      const csvUrl = connectionConfigJson.trim();
      console.log('[FeedSource] Fetching CSV from URL (legacy format):', csvUrl);
      
      const response = await fetch(csvUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/csv,text/plain,application/csv,*/*',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
      });
      
      console.log('[FeedSource] CSV Response Status:', response.status, response.statusText);
      
      if (!response.ok) {
        throw new Error(`Failed to download CSV: ${response.status} ${response.statusText}. URL: ${csvUrl}`);
      }
      
      fileContent = await response.text();
      console.log('[FeedSource] Downloaded CSV, size:', fileContent.length, 'bytes');
    } else {
      throw e;
    }
  }
  
  // Detect if content is actually JSON (some feeds use format=json in URL)
  const trimmedContent = fileContent.trim();
  if (trimmedContent.startsWith('{') || trimmedContent.startsWith('[')) {
    console.log('[FeedSource] Detected JSON content instead of CSV, parsing as JSON');
    try {
      const jsonData = JSON.parse(fileContent);
      // Handle various JSON structures
      if (Array.isArray(jsonData)) {
        console.log('[FeedSource] Parsed JSON array with', jsonData.length, 'records');
        return jsonData;
      } else if (jsonData.units && Array.isArray(jsonData.units)) {
        // RVOne format: { units: [...] }
        console.log('[FeedSource] Parsed RVOne JSON format with', jsonData.units.length, 'units');
        return jsonData.units;
      } else if (jsonData.account && jsonData.account.locations) {
        // Account/locations format - flatten units with location info
        const locations = Array.isArray(jsonData.account.locations.location) 
          ? jsonData.account.locations.location 
          : [jsonData.account.locations.location];
        
        const records: any[] = [];
        for (const location of locations) {
          if (location.units && location.units.unit) {
            const units = Array.isArray(location.units.unit) ? location.units.unit : [location.units.unit];
            const locationFields: any = {};
            for (const key in location) {
              if (key !== 'units') {
                locationFields[`Location_${key}`] = location[key];
              }
            }
            const unitsWithLocationInfo = units.map((unit: any) => ({
              ...locationFields,
              ...unit
            }));
            records.push(...unitsWithLocationInfo);
          }
        }
        console.log('[FeedSource] Parsed account/locations JSON with', records.length, 'records');
        return records;
      } else {
        // Single object - wrap in array
        console.log('[FeedSource] Parsed single JSON object, wrapping in array');
        return [jsonData];
      }
    } catch (jsonError) {
      console.log('[FeedSource] JSON parse failed, falling back to CSV parsing');
    }
  }

  const records = parse(fileContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
    relax_quotes: true,
  });
  
  console.log('[FeedSource] Parsed CSV records:', records.length);
  return records;
}

export async function processXMLFeed(connectionConfigJson: string): Promise<any[]> {
  let xmlUrl: string;
  
  try {
    const config: XMLConfig = JSON.parse(connectionConfigJson);
    xmlUrl = config.url;
  } catch (e) {
    xmlUrl = connectionConfigJson.trim();
  }
  
  if (!xmlUrl) {
    throw new Error('XML configuration must include a URL');
  }
  
  console.log('[FeedSource] Fetching XML from:', xmlUrl);
  
  const response = await fetch(xmlUrl);
  
  console.log('[FeedSource] XML Response Status:', response.status, response.statusText);
  
  if (!response.ok) {
    throw new Error(`Failed to download XML: ${response.status} ${response.statusText}. URL: ${xmlUrl}`);
  }

  const fileContent = await response.text();
  console.log('[FeedSource] Downloaded XML, size:', fileContent.length, 'bytes');
  
  return new Promise((resolve, reject) => {
    parseString(fileContent, { explicitArray: false, trim: true, normalize: true }, (err, result) => {
      if (err) {
        reject(new Error(`XML parsing failed: ${err.message}`));
        return;
      }
      
      console.log('[FeedSource] Parsed XML successfully');
      
      let records: any[] = [];
      
      if (result.account && result.account.locations && result.account.locations.location) {
        const locations = Array.isArray(result.account.locations.location) 
          ? result.account.locations.location 
          : [result.account.locations.location];
        
        console.log(`[FeedSource] Found ${locations.length} locations in account structure`);
        
        for (const location of locations) {
          if (location.units && location.units.unit) {
            const units = Array.isArray(location.units.unit) ? location.units.unit : [location.units.unit];
            
            const locationFields: any = {};
            for (const key in location) {
              if (key !== 'units') {
                locationFields[`Location_${key}`] = location[key];
              }
            }
            
            const unitsWithLocationInfo = units.map((unit: any) => ({
              ...locationFields,
              ...unit
            }));
            
            records.push(...unitsWithLocationInfo);
          }
        }
      } else if (result.Inventory && result.Inventory.Dealer) {
        const dealers = Array.isArray(result.Inventory.Dealer) ? result.Inventory.Dealer : [result.Inventory.Dealer];
        
        for (const dealer of dealers) {
          if (dealer.Units && dealer.Units.Unit) {
            const units = Array.isArray(dealer.Units.Unit) ? dealer.Units.Unit : [dealer.Units.Unit];
            
            const dealerFields: any = {};
            for (const key in dealer) {
              if (key !== 'Units') {
                dealerFields[`Dealer_${key}`] = dealer[key];
              }
            }
            
            const unitsWithDealerInfo = units.map((unit: any) => ({
              ...dealerFields,
              ...unit
            }));
            
            records.push(...unitsWithDealerInfo);
          }
        }
      } else if (result.vehicles && result.vehicles.vehicle) {
        records = Array.isArray(result.vehicles.vehicle) ? result.vehicles.vehicle : [result.vehicles.vehicle];
      } else if (result.inventory && result.inventory.item) {
        records = Array.isArray(result.inventory.item) ? result.inventory.item : [result.inventory.item];
      } else if (result.items && result.items.item) {
        records = Array.isArray(result.items.item) ? result.items.item : [result.items.item];
      } else {
        const findVehicleArray = (obj: any): any[] => {
          if (Array.isArray(obj)) return obj;
          if (typeof obj === 'object') {
            for (const key of Object.keys(obj)) {
              const found = findVehicleArray(obj[key]);
              if (found.length > 0) return found;
            }
          }
          return [];
        };
        records = findVehicleArray(result);
      }
      
      console.log('[FeedSource] Extracted', records.length, 'records from XML');
      resolve(records);
    });
  });
}

export async function processJSONFeed(connectionConfigJson: string): Promise<any[]> {
  let apiUrl: string;
  let dataPath: string | undefined;
  
  try {
    const config: JSONConfig = JSON.parse(connectionConfigJson);
    apiUrl = config.url;
    dataPath = config.dataPath;
  } catch (e) {
    apiUrl = connectionConfigJson.trim();
  }
  
  if (!apiUrl) {
    throw new Error('JSON configuration must include a URL');
  }
  
  console.log('[FeedSource] Fetching JSON from:', apiUrl);
  
  const response = await fetch(apiUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json, */*',
    },
  });
  
  console.log('[FeedSource] JSON Response Status:', response.status, response.statusText);
  
  if (!response.ok) {
    throw new Error(`Failed to download JSON: ${response.status} ${response.statusText}. URL: ${apiUrl}`);
  }
  
  const data = await response.json();
  console.log('[FeedSource] Parsed JSON response');
  
  let records: any[] = [];
  
  if (dataPath) {
    const pathParts = dataPath.split('.');
    let current = data;
    for (const part of pathParts) {
      if (current && current[part] !== undefined) {
        current = current[part];
      } else {
        throw new Error(`Data path "${dataPath}" not found in response`);
      }
    }
    records = Array.isArray(current) ? current : [current];
  } else if (Array.isArray(data)) {
    records = data;
  } else if (data.data && Array.isArray(data.data)) {
    records = data.data;
  } else if (data.items && Array.isArray(data.items)) {
    records = data.items;
  } else if (data.vehicles && Array.isArray(data.vehicles)) {
    records = data.vehicles;
  } else if (data.inventory && Array.isArray(data.inventory)) {
    records = data.inventory;
  } else {
    records = [data];
  }
  
  console.log('[FeedSource] Extracted', records.length, 'records from JSON');
  return records;
}

export async function processAPIFeed(connectionConfigJson: string): Promise<any[]> {
  let config: APIConfig;
  
  try {
    config = JSON.parse(connectionConfigJson);
  } catch (e) {
    config = { url: connectionConfigJson.trim() };
  }
  
  if (!config.url) {
    throw new Error('API configuration must include a URL');
  }
  
  console.log('[FeedSource] Fetching API data from:', config.url);
  
  const response = await fetch(config.url, {
    method: config.method || 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json, text/csv, */*',
      ...(config.headers || {}),
    },
  });
  
  console.log('[FeedSource] API Response Status:', response.status, response.statusText);
  
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}. URL: ${config.url}`);
  }
  
  const contentType = response.headers.get('content-type') || '';
  
  if (contentType.includes('text/csv') || contentType.includes('text/plain') || config.url.includes('format=csv')) {
    const fileContent = await response.text();
    console.log('[FeedSource] Parsing CSV response, size:', fileContent.length, 'bytes');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      relax_quotes: true,
    });
    console.log('[FeedSource] Parsed CSV records:', records.length);
    return records;
  } else {
    const data = await response.json();
    console.log('[FeedSource] Parsed JSON response');
    
    let records: any[] = [];
    if (Array.isArray(data)) {
      records = data;
    } else if (data.data && Array.isArray(data.data)) {
      records = data.data;
    } else if (data.items && Array.isArray(data.items)) {
      records = data.items;
    } else if (data.vehicles && Array.isArray(data.vehicles)) {
      records = data.vehicles;
    } else {
      records = [data];
    }
    
    console.log('[FeedSource] Extracted', records.length, 'records from API');
    return records;
  }
}

export async function fetchFeedData(feedType: string, connectionConfig: string): Promise<any[]> {
  console.log(`[FeedSource] Fetching data for feed type: ${feedType}`);
  
  switch (feedType) {
    case 'ftp':
      return processFTPFeed(connectionConfig);
    case 'csv':
    case 'manual_upload':
      return processCSVFeed(connectionConfig);
    case 'xml':
      return processXMLFeed(connectionConfig);
    case 'json':
      return processJSONFeed(connectionConfig);
    case 'api':
      return processAPIFeed(connectionConfig);
    default:
      throw new Error(`Unsupported feed type: ${feedType}`);
  }
}
