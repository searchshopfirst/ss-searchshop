# Public VDP Field Analysis

## Fields Currently Displayed on Public VDP (/vehicle/:id)

### Quick Stats Area (Top of page)
- **title** ✅
- **location** ✅
- **productRating** (mocked - not from DB)
- **viewsLast30Days** ✅ (maps to `views`)
- **saveCount** (mocked - not from DB, should use `saves`)
- **daysAvailable** (mocked - could calculate from `inventorySince`)

### Quick Specs Grid (4 cards)
- **mileage** ✅
- **length** ✅
- **fuelType** ✅
- **sleeps** ✅

### Pricing
- **price** ✅
- **originalPrice** ✅ (uses msrp → retailPrice → price)

### Overview Tab
- **description** ✅

### Features Tab
- **features** ✅ (array)

### Specifications Tab
- **year** ✅
- **make** ✅
- **model** ✅
- **floorplan** ✅ (maps to `trim`)
- **engine** ✅ (uses engine → engineDescription)
- **transmission** ✅
- **slides** ❌ NOT IN DATABASE (hardcoded null)
- **awnings** ❌ NOT IN DATABASE (hardcoded null)
- **generator** ❌ NOT IN DATABASE (hardcoded null)
- **mileage** ✅ (repeated)
- **extendedAttributes** ✅ (dynamically displays ALL extended attributes)

### Badges
- **condition** ✅ (new/used)
- **homeDelivery** ✅

### Images
- **imageUrls** ✅ (array)

---

## Database Fields NOT Currently Displayed (But Available!)

### Pricing (5 additional fields)
- `advertisedPrice` - could show as "Internet Price"
- `invoicePrice` - could show to dealers
- `retailPrice` - already used as fallback
- `stickerPrice` - could show as "MSRP"
- `msrp` - already used as fallback

### Identification (3 fields)
- `stockNumber` - useful for dealer reference
- `vin` - important for transparency
- `modelCode` - technical reference

### Dimensions (7 fields)
- `width` (inches)
- `interiorHeight` (inches)
- `exteriorHeight` (inches)
- `seatHeight` (inches)
- `groundClearance` (inches)
- `wheelbase` (inches)
- `weight` (pounds)

### Engine & Drivetrain (5 fields)
- `engineType` (V6, V8, etc.)
- `engineCC` (displacement)
- `driveTrain` (2WD, 4WD, AWD, etc.)
- `drive` (alternative drive field)
- `starter` (electric, kick, etc.)

### Capacity & Performance (2 fields)
- `doors`
- `horsepower`

### Fuel Efficiency (2 fields)
- `mpgCity`
- `mpgHighway`

### Colors (2 fields)
- `interiorColor`
- `exteriorColor`

### Features (2 arrays)
- `standardFeatures` (array)
- `optionalFeatures` (array)

### Media (3 fields)
- `videoLink`
- `videoEmbedCode`
- `inventoryUrl` (link to dealer's site)

### Special (2 fields)
- `oemCertified` (boolean)
- `carfaxHighlights` (text)

### Location & Status (2 fields)
- `inventorySince` (timestamp - could calculate days on market)
- `status` ("In Stock" or "Sold")
- `soldDate` (timestamp)

### Marketing (1 field)
- `featured` (boolean)

### Engagement (1 field)
- `saves` ❌ Currently using mocked `saveCount` instead

### System Fields
- `dealerId` (already being fetched separately)
- `type` (RV Class) - NOT displayed anywhere!
- `createdAt`, `updatedAt`

---

## Issues & Recommendations

### 🚨 Critical Issues
1. **`slides`, `awnings`, `generator`** - These are hardcoded to `null` but NOT in database
   - **Solution:** Add these as extended attributes OR add to vehicle table
   
2. **`type` field (RV Class)** - 100% populated but NOT displayed anywhere!
   - **Solution:** Display prominently (e.g., "Class A Motorhome")

3. **`saveCount`** - Using mocked data instead of `saves` field
   - **Solution:** Use actual `vehicle.saves` from database

4. **`daysAvailable`** - Using mocked data instead of calculating from `inventorySince`
   - **Solution:** Calculate: `Math.floor((Date.now() - new Date(inventorySince).getTime()) / (1000 * 60 * 60 * 24))`

### 📊 High-Value Missing Fields
These would greatly improve the VDP without changing layout:

**Specifications Tab - Easy Additions:**
- `stockNumber` - Add to identification section
- `vin` - Add to identification section
- `type` - Add prominently (RV Class/Type)
- `width`, `interiorHeight`, `exteriorHeight`, `weight` - Add dimensions subsection
- `doors` - Add to capacity
- `horsepower` - Add to performance
- `interiorColor`, `exteriorColor` - Add colors subsection
- `mpgCity`, `mpgHighway` - Add to fuel efficiency subsection
- `driveTrain` - Add to drivetrain
- `engineType` - Add to engine specs

**Features Tab - Easy Additions:**
- `standardFeatures` array - Show as separate section
- `optionalFeatures` array - Show as separate section

**Media - Easy Additions:**
- `videoLink` or `videoEmbedCode` - Add video player section
- `inventoryUrl` - Add "View on Dealer Site" button

**Special Badges/Highlights:**
- `oemCertified` - Show as badge if true
- `carfaxHighlights` - Show in overview or dedicated section
- `featured` - Show as badge if true

---

## Recommendation Summary

### Minimal Changes (High Impact)
1. Replace mocked data with actual DB fields
2. Add `type` (RV Class) prominently near title
3. Add more dimensions/specs to Specifications tab
4. Display `stockNumber` and `vin` for transparency
5. Show `standardFeatures` and `optionalFeatures` separately in Features tab
6. Add video player if `videoLink` or `videoEmbedCode` exists
7. Show `oemCertified` badge if true
8. Display `carfaxHighlights` in overview section

### Keep Extended Attributes Dynamic
✅ The current implementation already dynamically displays extended attributes - this is perfect!
