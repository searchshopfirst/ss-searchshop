#!/usr/bin/env npx tsx

import "dotenv/config";

const PROD_URL = process.env.NEXT_PUBLIC_PROD_URL || "https://ss-searchshop.replit.app";
const AUTH_KEY = process.env.SCRAPER_API_KEY;

async function syncToProduction() {
  console.log("🔄 Syncing data from development to production...");
  console.log(`📍 Target: ${PROD_URL}`);
  
  try {
    const response = await fetch(`${PROD_URL}/api/cron/auto-sync`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${AUTH_KEY}`,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error("❌ Sync failed:", data);
      process.exit(1);
    }

    console.log("✅ Sync completed successfully!");
    console.log(JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("❌ Error:", error);
    process.exit(1);
  }
}

syncToProduction();
