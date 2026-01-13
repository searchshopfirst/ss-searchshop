# Market Data Recalculation Guide

## Overview
Market data recalculation runs completely separate from your website to ensure **zero impact** on user browsing performance. The process uses a standalone script that connects to the database independently.

---

## Why Standalone?

### ✅ Benefits
- **No website slowdown** - Users browse normally during recalculation
- **No server load** - Runs in separate process from web application
- **Schedule flexibility** - Run anytime without affecting uptime
- **Safe execution** - Can be stopped/restarted without impacting site

### ⚠️ Important
Never run recalculation through the web admin UI button during business hours. Always use the standalone script.

---

## How to Run

### Prerequisites
- Terminal/shell access to your server
- The script is located at: `scripts/recalculate-market-data.js`

### Basic Commands

#### 1. All Verticals (Complete Recalculation)
```bash
tsx scripts/recalculate-market-data.js
```
**Processing time:** ~5-8 minutes for 15,464 vehicles

#### 2. Single Vertical (Recommended)
```bash
tsx scripts/recalculate-market-data.js rv
```
**Processing time:** ~2-3 minutes for 7,600 RVs

#### 3. Other Verticals
```bash
tsx scripts/recalculate-market-data.js boat
tsx scripts/recalculate-market-data.js auto
tsx scripts/recalculate-market-data.js cycle
tsx scripts/recalculate-market-data.js atv
tsx scripts/recalculate-market-data.js snowmobile
```

#### 4. Limited Test Run
```bash
tsx scripts/recalculate-market-data.js rv 100
```
**Note:** Only processes first 100 vehicles (useful for testing)

---

## Step-by-Step Instructions

### Option 1: Via Replit Shell
1. Open your Replit project
2. Click the **Shell** tab
3. Run the command:
   ```bash
   tsx scripts/recalculate-market-data.js rv
   ```
4. Wait for completion message
5. Badges will appear on search results immediately

### Option 2: Via SSH (Production Server)
1. SSH into your production server
2. Navigate to project directory
3. Run the command:
   ```bash
   tsx scripts/recalculate-market-data.js rv
   ```
4. Monitor output for progress

---

## What You'll See

### During Execution
```
==========================================
Market Data Recalculation Script
==========================================
This script runs independently from the website
and will not affect user browsing experience.
==========================================

🔄 Recalculating market data for RV vertical...

[MARKET COMPARISON] Starting recalculation for rv vertical
[MARKET COMPARISON] Found 7600 vehicles to process
[MARKET COMPARISON] Progress: 100/7600 (42 great deals found)
[MARKET COMPARISON] Progress: 200/7600 (87 great deals found)
...
```

### On Completion
```
✅ Recalculation Complete!

Results: 7600 vehicles processed, 3071 deals found

🗑️  Clearing cache to reflect new data...
✅ Cache cleared successfully

==========================================
Summary
==========================================
Total Vehicles Processed: 7600
Total Deals Found: 3071
Deal Rate: 40.4%
==========================================
```

---

## Recommended Schedule

### Weekly Recalculation
Run once per week to keep market data fresh:
- **Best time:** 2-4 AM (lowest traffic)
- **Day:** Tuesday or Wednesday
- **Command:** One vertical per day

### After Inventory Imports
Run immediately after importing new vehicles:
- Ensures new listings show badges
- Updates market medians with fresh data

### Example Weekly Schedule
```
Monday:    tsx scripts/recalculate-market-data.js rv
Tuesday:   tsx scripts/recalculate-market-data.js boat
Wednesday: tsx scripts/recalculate-market-data.js auto
Thursday:  tsx scripts/recalculate-market-data.js cycle
Friday:    tsx scripts/recalculate-market-data.js atv
Saturday:  tsx scripts/recalculate-market-data.js snowmobile
```

---

## Troubleshooting

### Script Doesn't Start
**Error:** `Command not found: tsx`

**Solution:** 
```bash
npm install -g tsx
```

### Database Connection Error
**Error:** `Connection refused`

**Solution:** Check DATABASE_URL environment variable is set

### Process Interrupted
**Solution:** Just re-run the same command - it's safe to restart

### No Deals Found
**Possible causes:**
- Prices need adjustment
- Not enough similar vehicles in database
- Check vehicle type/year distribution

---

## Performance Impact

### On Website
- ✅ **Zero impact** - Runs completely separate
- ✅ **Users unaffected** - Browsing continues normally
- ✅ **No downtime** - Site stays fully operational

### On Database
- ⚡ **Batch processing** - Processes 50 vehicles at a time
- ⚡ **Optimized queries** - Uses indexed fields
- ⚡ **Low overhead** - Minimal resource usage

### Processing Speed
- **RV (7,600 vehicles):** ~2-3 minutes
- **All verticals (15,464 vehicles):** ~5-8 minutes
- **Single vertical (avg):** ~1-2 minutes

---

## Automation (Optional)

### Using Cron (Linux/Mac)
Edit crontab:
```bash
crontab -e
```

Add weekly schedule (2 AM every Tuesday):
```cron
0 2 * * 2 cd /path/to/project && tsx scripts/recalculate-market-data.js rv
```

### Using Task Scheduler (Windows)
1. Open Task Scheduler
2. Create new task
3. Set trigger: Weekly, Tuesday 2 AM
4. Set action: Run `tsx scripts/recalculate-market-data.js rv`

---

## FAQ

**Q: Can I run this during business hours?**  
A: Yes! The standalone script has zero impact on the website.

**Q: How often should I run it?**  
A: Weekly is recommended, or after each inventory import.

**Q: What if I stop it mid-process?**  
A: Safe to stop anytime. Just re-run to resume.

**Q: Do I need to restart the website after?**  
A: No! Changes appear immediately. Cache is auto-cleared.

**Q: Can I run multiple verticals simultaneously?**  
A: Not recommended. Run one at a time for best performance.

**Q: How do I verify it worked?**  
A: Visit `/rv/search` and look for deal badges on vehicle cards.

---

## Support

For issues or questions:
1. Check logs for error messages
2. Verify database connection
3. Confirm vehicle data has valid pricing
4. Test with small batch first (`rv 100`)
