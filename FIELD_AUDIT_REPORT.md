# Database Field Audit Report - SearchShop Platform
**Generated:** November 18, 2025  
**Purpose:** Verify alignment with Scraper API before data reimport

---

## 🚗 VEHICLES TABLE - Complete Field Inventory

### Core Identification (REQUIRED)
- **id** - UUID primary key (auto-generated)
- **dealerId** - Foreign key to dealers table (REQUIRED)
- **vertical** - Vehicle category: "rv", "boat", "cycle", "atv", "auto", "snowmobile" (default: "rv")
- **title** - Full vehicle title (REQUIRED)
- **year** - Vehicle year (REQUIRED, integer)
- **make** - Manufacturer name (REQUIRED, text)
- **model** - Model name (REQUIRED, text)
- **type** - Vehicle type/body style (REQUIRED, text) - e.g., "Class A Motorhome", "Fifth Wheel"
- **condition** - "new" or "used" (default: "used")

### Import Tracking Fields
- **feedConfigId** - Which feed configuration imported this (nullable)
- **scraperName** - Which scraper imported this vehicle (nullable, text)
- **rawApiData** - Original API response stored as JSONB (nullable)

### Normalized Foreign Keys (All Nullable)
**RV Fields:**
- **rvTypeId** - Links to rv_types table
- **rvMakeId** - Links to rv_makes table
- **rvModelId** - Links to rv_models table
- **rvFloorplanId** - Links to rv_floorplans table

**Boat Fields:**
- **boatTypeId** - Links to boat_types table
- **boatMakeId** - Links to boat_makes table
- **boatModelId** - Links to boat_models table

**Cycle Fields:**
- **cycleTypeId** - Links to cycle_types table
- **cycleMakeId** - Links to cycle_makes table
- **cycleModelId** - Links to cycle_models table

**ATV Fields:**
- **atvTypeId** - Links to atv_types table
- **atvMakeId** - Links to atv_makes table
- **atvModelId** - Links to atv_models table

**Auto Fields:**
- **autoTypeId** - Links to auto_types table
- **autoMakeId** - Links to auto_makes table
- **autoModelId** - Links to auto_models table

**Snowmobile Fields:**
- **snowmobileTypeId** - Links to snowmobile_types table
- **snowmobileMakeId** - Links to snowmobile_makes table
- **snowmobileModelId** - Links to snowmobile_models table

### Pricing (ONLY 2 FIELDS - All Legacy Fields Removed)
- **retailPrice** - MSRP/Sticker Price (decimal 10,2)
- **advertisedPrice** - Dealer's Sale/Internet/Advertised Price (decimal 10,2)

### Market Comparison Data (Pre-calculated, System-Managed)
- **marketMedianPrice** - Median price of similar vehicles (decimal 10,2)
- **marketSavingsAmount** - Amount below market median (decimal 10,2)
- **percentBelowMarket** - Percentage below market (integer)
- **isGreatDeal** - Deprecated, use dealTier instead (boolean)
- **dealTier** - "exceptional" (10%+), "great" (7-9.9%), "good" (1-6.9%), null
- **marketCalculatedAt** - Timestamp of last calculation
- **similarVehicleCount** - Count of vehicles used for comparison (integer)

### Identification Fields
- **stockNumber** - Dealer stock number (text, nullable)
- **vin** - Vehicle Identification Number (text, nullable)
- **modelCode** - Manufacturer model code (text, nullable)

### Basic Specifications
- **mileage** - Odometer reading (REQUIRED, integer)
- **trim** - Trim level/package (text, nullable)
- **floorplan** - Raw floorplan text from feed (text, nullable)

### Dimensions (All Nullable)
- **length** - Length in feet (decimal 5,1) - supports decimals like 27.9
- **width** - Width in inches (integer)
- **interiorHeight** - Interior height in inches (integer)
- **exteriorHeight** - Exterior height in inches (integer)
- **seatHeight** - Seat height in inches (integer)
- **groundClearance** - Ground clearance in inches (decimal 5,2)
- **wheelbase** - Wheelbase in inches (integer)
- **weight** - Weight in pounds (integer)

### Capacity & Performance (All Nullable)
- **sleeps** - Sleeping capacity (integer)
- **doors** - Number of doors (integer)
- **horsepower** - Engine horsepower (integer)

### Fuel & Efficiency (All Nullable)
- **fuelType** - "diesel", "gas", "electric", etc. (text)
- **mpgCity** - City MPG (decimal 5,2)
- **mpgHighway** - Highway MPG (decimal 5,2)

### Engine & Drivetrain (All Nullable)
- **engine** - Engine description (text)
- **engineType** - "V6", "V8", "Inline-4", etc. (text)
- **engineDescription** - Detailed engine info (text)
- **engineCC** - Engine displacement in cubic centimeters (integer)
- **transmission** - Transmission type (text)
- **driveTrain** - "2WD", "4WD", "AWD", "FWD", "RWD" (text)
- **drive** - Alternative field for drive type (text)
- **starter** - Starter type: "electric", "kick", etc. (text)

### Colors (All Nullable)
- **interiorColor** - Interior color (text)
- **exteriorColor** - Exterior color (text)

### Features (All Nullable)
- **description** - Full vehicle description (text)
- **features** - Array of feature strings (text[])
- **standardFeatures** - Array of standard features (text[])
- **optionalFeatures** - Array of optional features (text[])

### Media
- **imageUrls** - Array of image URLs (REQUIRED, text[])
- **videoLink** - Video URL (text, nullable)
- **videoEmbedCode** - Video embed code (text, nullable)
- **inventoryUrl** - Link to dealer's listing page (text, nullable)

### Special Attributes
- **oemCertified** - OEM certification status (boolean, default: false)
- **carfaxHighlights** - Carfax report highlights (text, nullable)

### Location & Availability
- **location** - Location description (REQUIRED, text)
- **inventorySince** - Date added to inventory (timestamp, nullable)

### Inventory Status (SYSTEM-MANAGED - NOT MAPPABLE)
- **status** - "In Stock" or "Sold" (default: "In Stock")
- **soldDate** - When vehicle was marked as sold (timestamp, nullable)
- **isActive** - Marketplace visibility control (boolean, default: true)
  - **NOTE:** Scraper imports default to **FALSE** (inactive until reviewed)

### Marketing Flags
- **featured** - Featured listing status (boolean, default: false)
- **homeDelivery** - Home delivery available (boolean, default: false)

### Engagement Metrics (System-Managed)
- **views** - View count (integer, default: 0)
- **saves** - Save/favorite count (integer, default: 0)

### System Timestamps (Auto-Generated)
- **createdAt** - Record creation timestamp
- **updatedAt** - Record update timestamp

---

## 🏢 DEALERS TABLE - Fields Accessed

### Basic Information
- **id** - UUID primary key
- **originalUuid** - UUID from original data source
- **name** - Dealer name (REQUIRED)
- **status** - "active" or "inactive"
- **featured** - Featured dealer flag
- **shopTypes** - Array: ["RV", "Boat", "ATV", "Auto", "Cycle", "Snowmobile"]
- **description** - Dealer description
- **website** - Dealer website URL
- **operatingHours** - JSON string of hours by day
- **logoUrl** - Dealer logo URL
- **dealerImageUrls** - Array of dealer images
- **dealerVideoUrl** - Dealer video URL

### Contact Information
- **mainEmail**, **partsEmail**, **serviceEmail**, **salesEmail**, **customerServiceEmail**
- **mainPhone**, **partsPhone**, **servicePhone**, **salesPhone**, **customerServicePhone**
- **maskMainPhone**, **maskMainEmail** - Contact masking flags

### Lead Routing
- **leadRoutingContactDealer**, **leadRoutingRequestInfo**, **leadRoutingBuildMyDeal**
- **leadRoutingPreQualify**, **leadRoutingGetMyOffer**, **leadRoutingAdfxml**

### Location (REQUIRED)
- **address**, **city**, **state**, **zipcode**
- **latitude**, **longitude** (decimal 10,7) - REQUIRED for map view

### Review Integration
- **reviewUrlGoogle**, **reviewUrlYelp**, **reviewUrlFacebook**, **reviewUrlBbb**, **reviewUrlDealerrater**
- **reviewUrlTrustpilot**, **reviewUrlConsumerAffairs**, **reviewUrlCarsDotCom**, **reviewUrlEdmunds**
- **reviewUrlsOther** - JSON string of other review sites

### Review Scores (30-day aggregation)
- **googleScore**, **googleReviewCount**
- **yelpScore**, **yelpReviewCount**
- **facebookScore**, **facebookReviewCount**
- **bbbScore** (letter grade), **bbbReviewCount**
- **dealerraterScore**, **dealerraterReviewCount**
- **trustpilotScore**, **trustpilotReviewCount**
- **consumerAffairsScore**, **consumerAffairsReviewCount**
- **carsDotComScore**, **carsDotComReviewCount**
- **edmundsScore**, **edmundsReviewCount**
- **aggregateScore**, **aggregateReviewCount**, **lastAggregatedAt**

### Legacy Fields (Compatibility)
- **phone**, **email**, **rating**, **reviewCount**

---

## 📊 NORMALIZATION TABLES - Entity Structure

### Entity Types (For Each Vertical)
**Tables:** `rv_types`, `boat_types`, `cycle_types`, `atv_types`, `auto_types`, `snowmobile_types`

**Fields:**
- **id** - UUID primary key
- **standardName** - Canonical name (UNIQUE)
- **displayName** - Display-friendly name
- **category** - Subcategory grouping
- **searchSlug** - URL-friendly slug (UNIQUE)
- **sortOrder** - Display order
- **createdAt** - Timestamp

### Makes (For Each Vertical)
**Tables:** `rv_makes`, `boat_makes`, `cycle_makes`, `atv_makes`, `auto_makes`, `snowmobile_makes`

**Fields:**
- **id** - UUID primary key
- **standardName** - Canonical name (UNIQUE)
- **displayName** - Display-friendly name
- **searchSlug** - URL-friendly slug (UNIQUE)
- **logoUrl** - Manufacturer logo
- **sortOrder** - Display order
- **createdAt** - Timestamp

### Models (For Each Vertical)
**Tables:** `rv_models`, `boat_models`, `cycle_models`, `atv_models`, `auto_models`, `snowmobile_models`

**Fields:**
- **id** - UUID primary key
- **makeId** - Foreign key to corresponding make table (e.g., rv_make_id)
- **standardName** - Canonical name (UNIQUE within make)
- **displayName** - Display-friendly name
- **searchSlug** - URL-friendly slug
- **sortOrder** - Display order
- **createdAt** - Timestamp
- **CONSTRAINT:** (makeId, standardName) must be UNIQUE

### Floorplans (RV Only)
**Table:** `rv_floorplans`

**Fields:**
- **id** - UUID primary key
- **rvModelId** - Foreign key to rv_models
- **standardName** - Canonical floorplan (UNIQUE within model)
- **displayName** - Display-friendly name
- **searchSlug** - URL-friendly slug
- **description** - Floorplan description
- **sortOrder** - Display order
- **createdAt** - Timestamp
- **CONSTRAINT:** (rvModelId, standardName) must be UNIQUE

### Alias Tables (For All Entities)
**Pattern:** `{vertical}_{entity}_aliases` (e.g., `rv_make_aliases`, `boat_type_aliases`)

**Fields:**
- **id** - UUID primary key
- **{entity}Id** - Foreign key to parent entity (CASCADE DELETE)
- **aliasText** - Alternative name/variation
- **source** - "feed", "manual", "system", "auto-learned" (REQUIRED, NOT NULL)
- **createdAt** - Timestamp
- **CONSTRAINT:** Some alias tables have UNIQUE(aliasText), others allow duplicates

---

## 🔧 EXTENDED ATTRIBUTES SYSTEM

### Attribute Definitions Table
**Table:** `attribute_definitions`

**Fields:**
- **id** - UUID primary key
- **vertical** - Which vertical this attribute applies to
- **name** - Attribute name (e.g., "Hull Material", "Suspension Type")
- **displayName** - User-friendly name
- **dataType** - "text", "number", "boolean", "date", "url"
- **sortOrder** - Display order
- **createdAt** - Timestamp

### Vehicle Extended Attributes Table
**Table:** `vehicle_extended_attributes`

**Fields:**
- **id** - UUID primary key
- **vehicleId** - Foreign key to vehicles (CASCADE DELETE)
- **attributeId** - Foreign key to attribute_definitions (CASCADE DELETE)
- **value** - Attribute value (stored as text)
- **createdAt** - Timestamp

---

## 🔍 SCRAPER IMPORT FIELD MAPPING

### Scraper API → SearchShop Mapping

#### Common Field Mappings Used by Import Processor:
```
Scraper API Field       → SearchShop Field
─────────────────────────────────────────────
VIN / vin               → vin
Make                    → make
Model                   → model
Year                    → year
Body_Style              → type
Stock_Number            → stockNumber
Price                   → advertisedPrice
MSRP                    → retailPrice
Condition               → condition
Mileage                 → mileage
Description             → description
Images (array)          → imageUrls
Source_URL              → inventoryUrl
Dealer_Name             → (matched to dealers.name)
```

#### Special Handling by Import Processor:
1. **Images:** Parsed from comma-separated or array format → `imageUrls[]`
2. **Pricing:** String prices cleaned (remove `$`, `,`) → decimal
3. **Condition:** Normalized to "new" or "used" (case-insensitive matching)
4. **Mileage:** Defaults to `0` if missing
5. **Type:** Mapped from `Body_Style` field
6. **Status:** Scraper imports set to `"pending"` (not "In Stock")
7. **isActive:** Scraper imports set to `false` (inactive until reviewed)
8. **source:** Always set to `"scraper"`

---

## 📋 CRITICAL FIELDS FOR SCRAPER ALIGNMENT

### MUST PROVIDE (Required by Schema):
✅ **title** - Full vehicle title  
✅ **year** - Vehicle year (integer)  
✅ **make** - Manufacturer  
✅ **model** - Model name  
✅ **type** - Body style/vehicle type  
✅ **mileage** - Odometer (integer, can be 0)  
✅ **location** - Location description  
✅ **imageUrls** - At least one image URL (array)  
✅ **condition** - "new" or "used"  

### HIGHLY RECOMMENDED (For Market Features):
⭐ **advertisedPrice** - Required for "Great Deal" badges  
⭐ **stockNumber** OR **vin** - Required for duplicate detection  
⭐ **rvTypeId** (or other vertical type IDs) - Required for accurate filtering  

### System-Managed (DO NOT MAP FROM SCRAPER):
🚫 **id** - Auto-generated UUID  
🚫 **status** - Set to "pending" by import logic  
🚫 **isActive** - Set to `false` for scraper imports  
🚫 **soldDate** - Managed by system  
🚫 **views**, **saves** - Engagement metrics  
🚫 **createdAt**, **updatedAt** - Auto-generated  
🚫 **marketMedianPrice**, **marketSavingsAmount**, **percentBelowMarket**, **isGreatDeal**, **dealTier** - Calculated by market comparison service  

---

## 🎯 VALIDATION CHECKLIST FOR SCRAPER API

Before reimporting, verify your Scraper API provides:

### Core Data
- [ ] **VIN** or **Stock Number** (for duplicate detection)
- [ ] **Make, Model, Year** (for normalization)
- [ ] **Type/Body Style** (for vertical-specific filtering)
- [ ] **Condition** (new/used)
- [ ] **Mileage** (can be 0 for new vehicles)

### Pricing
- [ ] **Price** (Sale/Advertised price) → `advertisedPrice`
- [ ] **MSRP** (optional) → `retailPrice`

### Media
- [ ] **Images** (at least one URL, preferably as array)
- [ ] **Description** (optional but recommended)

### Location
- [ ] **Dealer Identifier** (to match with dealers table)
- [ ] **Location/City/State** (for location field)

### Optional But Valuable
- [ ] **Features** (array of strings)
- [ ] **Specifications** (length, sleeps, horsepower, etc.)
- [ ] **Colors** (interior/exterior)
- [ ] **Engine details** (transmission, fuel type, etc.)
- [ ] **Source URL** → `inventoryUrl`

---

## 📝 NOTES

1. **Normalized IDs** (rvTypeId, rvMakeId, etc.) are populated automatically by the normalization service based on raw text values (type, make, model)

2. **Alias Learning:** The system automatically creates aliases when it encounters variations of known entities

3. **Extended Attributes:** Any fields not matching standard vehicle fields can be stored in `vehicle_extended_attributes`

4. **Pricing Simplification:** Only 2 price fields remain - `retailPrice` (MSRP) and `advertisedPrice` (Sale Price)

5. **Market Comparison:** Pre-calculated and stored in the vehicles table (not recalculated on every search)

6. **Scraper Defaults:**
   - `status` → `"pending"`
   - `isActive` → `false`
   - `source` → `"scraper"`
   - `scraperName` → Name of scraper configuration
   - `rawApiData` → Complete API response (JSONB)

---

## 🔗 FIELD COUNT SUMMARY

| Category | Field Count |
|----------|-------------|
| **Vehicles Table** | 72 total fields |
| - Core Identification | 9 fields |
| - Normalized Foreign Keys | 18 fields (6 verticals × 3-4 each) |
| - Pricing | 2 fields |
| - Market Comparison | 6 fields |
| - Specifications | 20+ fields |
| - Media & Features | 7 fields |
| - System Fields | 10+ fields |
| **Dealers Table** | 50+ fields |
| **Normalization Tables** | 6 verticals × 3-4 entity types each |
| **Extended Attributes** | Unlimited dynamic fields |

**Total Core Fields Accessed:** ~150+ across all tables  
**Total Including Normalization:** ~300+ with all alias tables  

---

**Last Updated:** November 18, 2025  
**Platform Version:** Multi-Vertical Vehicle Marketplace v2.0  
**Database:** PostgreSQL with Drizzle ORM
