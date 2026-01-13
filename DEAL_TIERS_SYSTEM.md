# Three-Tier Deal Badge System

## Overview
The platform now features a sophisticated three-tier deal classification system that helps buyers identify exceptional pricing opportunities across all vehicle verticals (RVs, boats, cycles, ATVs, autos, snowmobiles).

## Deal Tiers

### 🏆 Exceptional Deal (10%+ below market)
- **Color:** Green
- **Icon:** Circular green badge with down arrow
- **Threshold:** 10% or more below market median
- **Display:** Shows in white card area below vehicle image

### 💎 Great Deal (7-9.9% below market)
- **Color:** Blue
- **Icon:** Circular blue badge with down arrow
- **Threshold:** 7% to 9.9% below market median
- **Display:** Shows in white card area below vehicle image

### ✨ Good Deal (1-6.9% below market)
- **Color:** Gray/Muted
- **Icon:** Circular gray badge with down arrow
- **Threshold:** 1% to 6.9% below market median
- **Display:** Shows in white card area below vehicle image

## How It Works

### Pre-Calculated Market Data
- Market comparison data is pre-calculated and stored in the database
- Enables instant badge display without performance impact
- Uses 6 database fields:
  - `marketMedianPrice`: Median price of similar vehicles
  - `marketSavingsAmount`: Dollar amount below market
  - `percentBelowMarket`: Percentage below market
  - `isGreatDeal`: Legacy boolean (7%+)
  - `dealTier`: New tier classification ("exceptional", "great", "good")
  - `similarVehicleCount`: Number of comparisons used
  - `marketCalculatedAt`: Timestamp of calculation

### Comparison Logic
- Finds similar vehicles: Same type, year ±3 years
- Calculates market median price
- Determines savings percentage
- Assigns tier based on threshold
- Stores results for instant access

## Visual Design

### Badge Display
- **Location:** White card area below vehicle image
- **Layout:** Horizontal with circular icon + text
- **Components:**
  1. Circular colored background with down arrow icon
  2. Bold tier label ("Exceptional Deal", "Great Deal", "Good Deal")
  3. Gray text showing percentage below market

### Example Display
```
[🔵] Great Deal  7% below market
```

## Admin Controls

### One-Click Button (Recommended)
Market data recalculation can be triggered with a button that spawns a **separate background process**.

**Location:** Admin Dashboard → Quality Tab (`/admin?tab=quality`)

**How to Use:**
1. Select vertical from dropdown (RV, Boat, Auto, etc.)
2. Click **"Recalculate Market Data"** button
3. Process starts immediately in background
4. Website continues running normally (zero impact!)
5. Results appear automatically in 2-8 minutes

**Benefits:**
- ✅ One-click convenience
- ✅ Zero impact on user browsing
- ✅ Runs as separate process
- ✅ No website slowdown
- ✅ Safe to run during business hours

### Alternative: Standalone Script
You can also run the script manually via command line:

**Location:** `scripts/recalculate-market-data.js`

**Usage:**
```bash
# Single vertical
tsx scripts/recalculate-market-data.js rv

# All verticals
tsx scripts/recalculate-market-data.js
```

**See:** `MARKET_DATA_RECALCULATION_GUIDE.md` for complete instructions

## Performance Optimization

### Pre-Calculated Approach
- **Problem:** N+1 query issue on search results
- **Solution:** Pre-calculate and store market data
- **Benefit:** Instant badge display, fast filtering
- **Trade-off:** Manual recalculation required

### Database Indexing
- Indexed `dealTier` field for fast filtering
- Enables "Great Deals Only" filter
- Optimized search performance

## Expected Results

### RV Vertical Example
Based on test data with 7,600 vehicles:
- **Exceptional Deals:** ~15-20% of inventory
- **Great Deals:** ~10-15% of inventory
- **Good Deals:** ~10-15% of inventory
- **Total deals:** ~40-50% of inventory

### Coverage
- Only vehicles with valid pricing and market data show badges
- Requires minimum 1 similar vehicle for comparison
- Updates when market data is recalculated

## Migration Notes

### Database Changes
- New field: `dealTier` (text)
- New index: `vehicles_deal_tier_idx`
- Backwards compatible with legacy `isGreatDeal` field

### API Changes
- Search results now return `dealTier` in `marketComparison` object
- Frontend displays tier-specific badges
- Old badge overlay removed from image area

## Next Steps

1. **Recalculate Market Data**
   - Use admin UI button to populate dealTier values
   - Recommended: Start with RV vertical as test

2. **Verify Display**
   - Check search results for tier badges
   - Confirm colors and icons match design
   - Test on mobile and desktop

3. **Schedule Regular Updates**
   - Weekly recalculation recommended
   - After each inventory import
   - Use dropdown to target specific verticals
