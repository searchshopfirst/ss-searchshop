import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

const SCRAPER_API_BASE = 'https://ss-scraper.replit.app';
const FILE_INFO_URL = `${SCRAPER_API_BASE}/api/feed/file-info`;
const DIRECT_URL_ENDPOINT = `${SCRAPER_API_BASE}/api/feed/direct-url`;
const INVENTORY_FEED_URL = `${SCRAPER_API_BASE}/public/inventory-feed.json`;

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const logs: string[] = [];
  const startTime = Date.now();
  
  const addLog = (message: string) => {
    logs.push(`[${new Date().toISOString()}] ${message}`);
  };

  let directUrlAvailable = false;
  let directUrlExpiry = '';

  try {
    addLog(`Starting inventory feed connection test`);
    addLog(`File Info URL: ${FILE_INFO_URL}`);
    addLog(`Direct URL Endpoint: ${DIRECT_URL_ENDPOINT}`);
    addLog(`Feed URL: ${INVENTORY_FEED_URL}`);
    addLog(`Note: Public endpoint - no API key required`);

    // Test direct URL endpoint first (fastest, most reliable - bypasses app cold starts)
    addLog(`Checking direct URL endpoint (Google Cloud Storage)...`);
    try {
      const directResponse = await fetch(DIRECT_URL_ENDPOINT, {
        signal: AbortSignal.timeout(15000),
        headers: { 'Accept': 'application/json' },
      });
      
      if (directResponse.ok) {
        const directData = await directResponse.json();
        if (directData.exists && directData.directUrl) {
          directUrlAvailable = true;
          directUrlExpiry = directData.expiresIn || '1 hour';
          addLog(`Direct URL: AVAILABLE (expires in ${directUrlExpiry})`);
          addLog(`Note: Direct URL bypasses app cold starts - most reliable method`);
        } else {
          addLog(`Direct URL: NOT AVAILABLE - ${directData.error || 'Feed does not exist'}`);
        }
      } else {
        addLog(`Direct URL endpoint returned: ${directResponse.status}`);
      }
    } catch (directError: any) {
      addLog(`Direct URL check failed: ${directError.message}`);
    }

    // Test file-info endpoint (for metadata)
    addLog(`Checking feed file info...`);
    const fetchStart = Date.now();
    
    let feedOk = false;
    let feedStatus = 0;
    let fileSize = '';
    let exportedAt = '';
    let responsePreview = '';
    
    try {
      const response = await fetch(FILE_INFO_URL, {
        signal: AbortSignal.timeout(30000),
        headers: {
          'Accept': 'application/json',
        },
      });
      feedStatus = response.status;
      addLog(`File info endpoint response: ${feedStatus}`);
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.exists) {
          fileSize = data.sizeMB || 'Unknown';
          exportedAt = data.updated || 'Unknown';
          
          addLog(`Feed file exists: YES`);
          addLog(`Feed file size: ${fileSize}`);
          addLog(`Last updated: ${exportedAt}`);
          addLog(`Content type: ${data.contentType || 'Unknown'}`);
          addLog(`Download URL: ${data.downloadUrl || '/public/inventory-feed.json'}`);
          
          feedOk = true;
          
          responsePreview = JSON.stringify(data, null, 2);
        } else {
          addLog(`ERROR: Feed file does not exist on the server`);
        }
      } else {
        const errorText = await response.text().catch(() => 'Could not read error response');
        addLog(`ERROR: File info endpoint returned ${feedStatus}`);
        addLog(`Error response: ${errorText.substring(0, 500)}`);
      }
    } catch (fetchError: any) {
      if (fetchError.name === 'TimeoutError' || fetchError.name === 'AbortError') {
        addLog(`ERROR: Request timed out after 30 seconds`);
      } else {
        addLog(`ERROR: File info fetch failed - ${fetchError.message}`);
      }
    }
    
    const fetchTime = Date.now() - fetchStart;
    addLog(`File info check completed in ${fetchTime}ms`);

    const responseTime = Date.now() - startTime;
    const success = feedOk || directUrlAvailable;
    
    addLog(`Connection test ${success ? 'PASSED' : 'FAILED'} in ${responseTime}ms`);

    return NextResponse.json({
      success,
      message: success 
        ? directUrlAvailable
          ? `Direct URL available (expires in ${directUrlExpiry}). File size: ${fileSize}. Last updated: ${exportedAt}`
          : `Inventory feed connected successfully. File size: ${fileSize}. Last updated: ${exportedAt}`
        : `Failed to connect to inventory feed (HTTP ${feedStatus})`,
      logs,
      responseTime,
      fileSize,
      exportedAt,
      statusCode: feedStatus,
      directUrlAvailable,
      directUrlExpiry,
      responsePreview: success ? responsePreview : undefined,
    });
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    addLog(`ERROR: ${error.message}`);
    
    return NextResponse.json({
      success: false,
      message: error.message || "Connection test failed",
      logs,
      responseTime,
    });
  }
}
