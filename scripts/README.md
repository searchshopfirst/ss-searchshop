# Scripts Directory

This directory contains standalone maintenance scripts that run independently from the main web application.

## Available Scripts

### `recalculate-market-data.js`
Recalculates market comparison data for deal badges without affecting website performance.

**Purpose:** Updates three-tier deal classifications (Exceptional/Great/Good) for all vehicles

**Usage:**
```bash
# All verticals
tsx scripts/recalculate-market-data.js

# Specific vertical
tsx scripts/recalculate-market-data.js rv

# Limited test run
tsx scripts/recalculate-market-data.js rv 100
```

**When to run:**
- Weekly (recommended)
- After importing new inventory
- During off-peak hours (2-4 AM)

**See also:** `MARKET_DATA_RECALCULATION_GUIDE.md` for complete documentation

---

## Why Standalone Scripts?

These scripts run in a **separate process** from the web application to ensure:
- ✅ Zero impact on user browsing
- ✅ No website slowdown
- ✅ Independent resource usage
- ✅ Safe execution during business hours

---

## Running Scripts in Replit

1. Open the **Shell** tab
2. Navigate to project root (if not already there)
3. Run the script:
   ```bash
   tsx scripts/[script-name].js
   ```
4. Monitor output in the shell
5. Wait for completion message

---

## Best Practices

1. **Test first:** Run with a limit parameter to test on small batch
2. **Schedule wisely:** Use low-traffic hours when possible
3. **One at a time:** Don't run multiple heavy scripts simultaneously
4. **Monitor output:** Watch for errors or unexpected behavior
5. **Document runs:** Keep track of when scripts were last executed
