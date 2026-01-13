/**
 * Test script to verify Great Deal badges in search results
 */

async function testSearchResults() {
  console.log('\n🔍 Testing Search Results API...\n');

  try {
    // Test 1: Regular search with RVs
    console.log('Test 1: Fetching RV search results...');
    const response = await fetch('http://localhost:5000/api/vehicles?vertical=rv&limit=10');
    const data = await response.json();
    
    console.log(`✅ Found ${data.vehicles.length} vehicles`);
    
    // Check for vehicles with market comparison data
    const vehiclesWithGreatDeals = data.vehicles.filter((v: any) => v.marketComparison?.isGoodDeal === true);
    console.log(`🎯 Great Deals found: ${vehiclesWithGreatDeals.length}/${data.vehicles.length}\n`);
    
    if (vehiclesWithGreatDeals.length > 0) {
      console.log('Sample Great Deals:');
      vehiclesWithGreatDeals.slice(0, 3).forEach((v: any, i: number) => {
        console.log(`\n${i + 1}. ${v.title}`);
        console.log(`   Price: $${v.advertisedPrice}`);
        console.log(`   Market Median: $${v.marketComparison.marketMedian}`);
        console.log(`   💰 Save: $${Math.round(v.marketComparison.savingsAmount)} (${v.marketComparison.percentBelowMarket}% below market)`);
        console.log(`   Similar vehicles: ${v.marketComparison.similarCount}`);
      });
    }
    
    // Test 2: Great Deals Only filter
    console.log('\n\nTest 2: Testing Great Deals Only filter...');
    const greatDealsResponse = await fetch('http://localhost:5000/api/vehicles?vertical=rv&greatDealsOnly=true&limit=5');
    const greatDealsData = await greatDealsResponse.json();
    
    console.log(`✅ Great Deals Only: ${greatDealsData.vehicles.length} vehicles returned`);
    
    // Verify all have marketComparison
    const allHaveGreatDeals = greatDealsData.vehicles.every((v: any) => v.marketComparison?.isGoodDeal === true);
    console.log(`${allHaveGreatDeals ? '✅' : '❌'} All vehicles are Great Deals: ${allHaveGreatDeals}`);
    
    console.log('\n🎉 Tests Complete!\n');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

testSearchResults();
