/**
 * Test script to run market data recalculation
 * Usage: tsx test-market-recalculation.ts [vertical] [limit]
 */

import { recalculateMarketDataForVertical, recalculateAllMarketData } from './server/market-comparison-service';

async function main() {
  const vertical = process.argv[2]; // Optional: 'rv', 'boat', etc.
  const limit = process.argv[3] ? parseInt(process.argv[3]) : undefined;

  console.log('\n🚀 Starting Market Data Recalculation Test...\n');

  try {
    if (vertical) {
      console.log(`📊 Recalculating for ${vertical.toUpperCase()} vertical${limit ? ` (limit: ${limit})` : ''}...\n`);
      const result = await recalculateMarketDataForVertical(vertical, limit);
      
      console.log('\n✅ Recalculation Complete!');
      console.log(`   Processed: ${result.processed} vehicles`);
      console.log(`   Great Deals Found: ${result.updated} vehicles`);
      console.log(`   Success Rate: ${result.processed > 0 ? Math.round((result.updated / result.processed) * 100) : 0}%\n`);
    } else {
      console.log(`📊 Recalculating for ALL verticals${limit ? ` (limit: ${limit} per vertical)` : ''}...\n`);
      const results = await recalculateAllMarketData(limit);
      
      console.log('\n✅ Recalculation Complete!\n');
      
      // Display results by vertical
      for (const [vert, result] of Object.entries(results)) {
        console.log(`   ${vert.toUpperCase()}: ${result.updated} great deals / ${result.processed} processed`);
      }
      
      // Calculate totals
      const totals = Object.values(results).reduce(
        (acc, curr) => ({
          processed: acc.processed + curr.processed,
          updated: acc.updated + curr.updated,
        }),
        { processed: 0, updated: 0 }
      );
      
      console.log(`\n   TOTAL: ${totals.updated} great deals / ${totals.processed} processed`);
      console.log(`   Overall Success Rate: ${totals.processed > 0 ? Math.round((totals.updated / totals.processed) * 100) : 0}%\n`);
    }

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error during recalculation:', error);
    process.exit(1);
  }
}

main();
