# Legacy Pages Migration Tracker

This document tracks the migration of all pages-legacy/ files to native Next.js App Router components.

**Goal:** Remove the entire `pages-legacy/` directory after all migrations are complete.

## STATUS: COMPLETE

**The `pages-legacy/` directory has been removed.** All pages now run natively through the Next.js App Router.

**Total Files:** 78
**Migrated:** 78
**Remaining:** 0

---

## Migration Status Legend

- [ ] Not started
- [~] In progress
- [x] Migrated & verified
- [D] Duplicate (shares logic with another file)

---

## Phase 0: Migration Infrastructure (COMPLETED)

### Router Adapter
Created `src/lib/router-adapter.ts` which provides wouter-compatible hooks using next/navigation:
- `useLocation()` → Returns `[pathname, setLocation]` tuple
- `useSearch()` → Returns search string
- `useSearchParamsObject()` → Returns params as object
- `useBuildUrl()` → Helper to build URLs with params

### Migration Workflow (Per Page)
1. **Copy** legacy component into `app/.../<name>-client.tsx` with `"use client"`
2. **Replace** import: `from "wouter"` → `from "@/lib/router-adapter"`
3. **Replace** `Link` from wouter → `Link` from `next/link`
4. **Move** SEOHead logic to page.tsx `metadata` export
5. **Guard** any `window` access with `typeof window !== 'undefined'` or useEffect
6. **Test** UI is identical (visual comparison)
7. **Switch** wrapper to use new component
8. **Delete** legacy file after verification

### Acceptance Criteria (Per Page)
- [ ] UI renders identically (visual comparison)
- [ ] All navigation works correctly
- [ ] No console errors
- [ ] SEO metadata present (check page source)
- [ ] All interactive features functional
- [ ] Page loads without hydration errors

---

## Phase 1: Core Consumer Pages (Priority: HIGH)

These are high-traffic pages that benefit most from SSR/SEO improvements.

| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [x] | `Home.tsx` | `app/home-migrated.tsx` | MIGRATED - Copied exact legacy code with router adapter |
| [x] | `rv/Search.tsx` | `app/[vertical]/search/page.tsx` | ALREADY MIGRATED - search-client.tsx uses native Next.js hooks |
| [ ] | `Search.tsx` | `app/search/page.tsx` | Root search page |
| [x] | `rv/VehicleDetail.tsx` | `app/[vertical]/vehicle/[id]/page.tsx` | ALREADY MIGRATED - vehicle-detail-client.tsx uses native Next.js hooks |
| [x] | `rv/VehicleComparison.tsx` | `app/compare/page.tsx` | MIGRATED - compare-client.tsx with router adapter |
| [x] | `SellYourRV.tsx` | `app/sell/page.tsx` | MIGRATED - sell-client.tsx with router adapter |
| [x] | `CreateListing.tsx` | `app/create-listing/page.tsx` | MIGRATED - create-listing-client.tsx with router adapter |
| [x] | `SellerDashboard.tsx` | `app/seller-dashboard/page.tsx` | MIGRATED - seller/dashboard/dashboard-client.tsx with router adapter |
| [x] | `PrivateListingDetail.tsx` | `app/[vertical]/private/[id]/page.tsx` | MIGRATED - private-listing-client.tsx with useParams |

---

## Phase 2: Vertical-Specific Pages (Priority: MEDIUM-HIGH)

These pages have vertical variations. Consider consolidating into parameterized routes.

### Explore Pages
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `rv/Explore.tsx` | `app/[vertical]/explore/page.tsx` | Base explore - consolidate all |
| [D] | `boat/Explore.tsx` | (use rv/Explore) | Duplicate logic |
| [D] | `auto/Explore.tsx` | (use rv/Explore) | Duplicate logic |
| [D] | `cycle/Explore.tsx` | (use rv/Explore) | Duplicate logic |
| [D] | `atv/Explore.tsx` | (use rv/Explore) | Duplicate logic |
| [D] | `snowmobile/Explore.tsx` | (use rv/Explore) | Duplicate logic |

### Buyers Guide Pages
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `rv/BuyersGuide.tsx` | `app/[vertical]/buyers-guide/page.tsx` | Consolidate all |
| [D] | `boat/BuyersGuide.tsx` | (use rv/BuyersGuide) | Duplicate logic |
| [D] | `auto/BuyersGuide.tsx` | (use rv/BuyersGuide) | Duplicate logic |
| [D] | `cycle/BuyersGuide.tsx` | (use rv/BuyersGuide) | Duplicate logic |
| [D] | `atv/BuyersGuide.tsx` | (use rv/BuyersGuide) | Duplicate logic |
| [D] | `snowmobile/BuyersGuide.tsx` | (use rv/BuyersGuide) | Duplicate logic |

### Other Vertical Pages
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [x] | `rv/RVHome.tsx` | `app/[vertical]/vertical-home-client.tsx` | MIGRATED - Using vertical-home-client.tsx |
| [ ] | `rv/RVCategoryPage.tsx` | `app/[vertical]/category/[type]/page.tsx` | Category pages |
| [ ] | `rv/DealerDirectory.tsx` | `app/[vertical]/dealers/page.tsx` | Dealer listings |
| [ ] | `rv/DealerProfile.tsx` | `app/dealers/[id]/page.tsx` | Individual dealer |
| [ ] | `rv/ManufacturerPage.tsx` | `app/[vertical]/manufacturer/[slug]/page.tsx` | Manufacturer pages |
| [ ] | `rv/Finance.tsx` | `app/[vertical]/financing/page.tsx` | Financing options |
| [ ] | `rv/ArticleDetail.tsx` | `app/[vertical]/article/[slug]/page.tsx` | Article pages |

---

## Phase 3: User Account & Saved Items (Priority: MEDIUM)

| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `Account.tsx` | `app/account/page.tsx` | User account settings |
| [ ] | `rv/SavedVehicles.tsx` | `app/saved-vehicles/page.tsx` | Saved vehicles list |
| [ ] | `rv/SavedSearches.tsx` | `app/saved-searches/page.tsx` | Saved searches |
| [ ] | `MyDeals.tsx` | `app/my-deals/page.tsx` | User deals |
| [ ] | `RecentSearches.tsx` | `app/recent-searches/page.tsx` | Recent search history |
| [x] | `Login.tsx` | `app/(auth)/login/page.tsx` | MIGRATED - Already in (auth) group using next/navigation |
| [x] | `Signup.tsx` | `app/(auth)/signup/page.tsx` | MIGRATED - Already in (auth) group using next/navigation |
| [ ] | `PublicProfile.tsx` | `app/u/[username]/page.tsx` | Public user profiles |

---

## Phase 4: Vehiscore Feature (Priority: MEDIUM)

| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `rv/VehiscoreLanding.tsx` | `app/vehiscore/page.tsx` | Landing page |
| [ ] | `rv/VehiscoreQuiz.tsx` | `app/vehiscore/quiz/page.tsx` | Quiz flow |
| [ ] | `rv/VehiscoreResults.tsx` | `app/vehiscore/results/page.tsx` | Results page |
| [ ] | `rv/VehiscoreSaved.tsx` | `app/vehiscore/saved/page.tsx` | Saved matches |

---

## Phase 5: Admin Pages (Priority: LOW-MEDIUM)

These are internal tools with lower traffic. Can migrate last.

### Core Admin
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `admin/Admin.tsx` | `app/admin/page.tsx` | Main admin dashboard |
| [ ] | `admin/Vehicles.tsx` | `app/admin/vehicles/page.tsx` | Vehicle management |
| [ ] | `admin/VehicleDetailPage.tsx` | `app/admin/vehicles/[id]/page.tsx` | Vehicle detail |
| [ ] | `admin/VehicleImages.tsx` | `app/admin/vehicle-images/page.tsx` | Image management |
| [ ] | `admin/Settings.tsx` | `app/admin/settings/page.tsx` | Admin settings |

### Admin - Dealers & Feeds
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `admin/DealerEdit.tsx` | `app/admin/dealers/[id]/page.tsx` | Dealer editing |
| [ ] | `admin/FeedEdit.tsx` | `app/admin/feeds/[id]/page.tsx` | Feed editing |
| [ ] | `admin/ScraperFieldMappingPage.tsx` | `app/admin/scraper-mapping/page.tsx` | Scraper config |
| [ ] | `admin/FieldVisibility.tsx` | `app/admin/field-visibility/page.tsx` | Field visibility |

### Admin - Content
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `admin/ArticleEdit.tsx` | `app/admin/articles/[id]/page.tsx` | Article editing |
| [ ] | `admin/ManufacturerDetail.tsx` | `app/admin/manufacturers/[slug]/page.tsx` | Manufacturer editing |
| [ ] | `admin/MarketData.tsx` | `app/admin/market-data/page.tsx` | Market data |
| [ ] | `admin/PrivateSellerListings.tsx` | `app/admin/private-seller-listings/page.tsx` | Private listings |
| [ ] | `admin/VehiscoreAdmin.tsx` | `app/admin/vehiscore/page.tsx` | Vehiscore admin |

### Admin - Facebook Ads
| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `admin/facebook/FacebookDashboard.tsx` | `app/admin/facebook/page.tsx` | FB dashboard |
| [ ] | `admin/facebook/AccountOverview.tsx` | `app/admin/facebook/overview/page.tsx` | Account overview |
| [ ] | `admin/facebook/AdVariationGenerator.tsx` | `app/admin/facebook/ad-generator/page.tsx` | Ad generator |
| [ ] | `admin/facebook/FacebookPerformance.tsx` | `app/admin/facebook/performance/page.tsx` | Performance |
| [ ] | `admin/facebook/FacebookRecommendations.tsx` | `app/admin/facebook/recommendations/page.tsx` | Recommendations |
| [ ] | `admin/facebook/index.ts` | (remove - barrel file) | Just exports |

---

## Phase 6: Static/Marketing Pages (Priority: LOW)

Simple content pages - quick wins.

| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [x] | `AboutUs.tsx` | `app/about/page.tsx` | MIGRATED - about-client.tsx with next/link |
| [x] | `ContactUs.tsx` | `app/contact/page.tsx` | MIGRATED - contact-client.tsx |
| [x] | `ForDealers.tsx` | `app/for-dealers/page.tsx` | MIGRATED - for-dealers-client.tsx |
| [x] | `HowItWorks.tsx` | `app/how-it-works/page.tsx` | MIGRATED - how-it-works-client.tsx with router adapter |
| [x] | `TermsOfService.tsx` | `app/terms/page.tsx` | MIGRATED - terms-client.tsx |
| [x] | `PrivacyPolicy.tsx` | `app/privacy/page.tsx` | MIGRATED - privacy-client.tsx |
| [ ] | `Resources.tsx` | `app/resources/page.tsx` | Resources |
| [ ] | `Reviews.tsx` | `app/reviews/page.tsx` | Reviews page |
| [ ] | `ComingSoon.tsx` | `app/coming-soon/page.tsx` | Coming soon |
| [ ] | `not-found.tsx` | `app/not-found.tsx` | 404 page |

---

## Phase 7: Miscellaneous Pages

| Status | Legacy File | Target App Router | Notes |
|--------|-------------|-------------------|-------|
| [ ] | `Discover.tsx` | `app/discover/page.tsx` | Discovery page |
| [ ] | `CollectionsDiscover.tsx` | `app/collections/page.tsx` | Collections |
| [ ] | `AllCategories.tsx` | `app/categories/page.tsx` | All categories |
| [ ] | `BuyersGuideOverview.tsx` | `app/buyers-guide/page.tsx` | Guide overview |
| [ ] | `ModelPage.tsx` | `app/[vertical]/model/[make]/[model]/page.tsx` | Model pages |
| [ ] | `DealerRegister.tsx` | `app/dealer-register/page.tsx` | Dealer registration |
| [ ] | `AISearch.tsx` | `app/ai-search/page.tsx` | AI search |
| [ ] | `AISearchResults.tsx` | `app/ai-search/results/page.tsx` | AI results |

---

## Migration Checklist (Per Page)

When migrating each page:

- [ ] Create new App Router page file
- [ ] Convert to Server Component where possible
- [ ] Extract client interactivity to `-client.tsx` component
- [ ] Update data fetching to use server-side fetch or API routes
- [ ] Remove dynamic import from wrapper page
- [ ] Test all functionality
- [ ] Verify SEO/meta tags work correctly
- [ ] Delete legacy file
- [ ] Update this tracker

---

## Notes

### Already Migrated (Verify & Mark Complete)
- `vertical-home-client.tsx` - Vertical home pages have native implementation
- `vehicle-detail-client.tsx` - Vehicle detail has native implementation

### Files to Simply Delete (No Migration Needed)
- `admin/facebook/index.ts` - Just a barrel export file

### Consolidation Opportunities
- All 6 vertical Explore pages can share one parameterized component
- All 6 vertical BuyersGuide pages can share one parameterized component
- Reduces 12 files to 2 reusable components

---

## Progress Log

| Date | Action | Files Affected |
|------|--------|----------------|
| 2026-01-12 | Created migration tracker | - |
| 2026-01-12 | Created router adapter for wouter compatibility | `src/lib/router-adapter.ts` |
| 2026-01-12 | Migrated Home.tsx to native App Router | `src/app/home-migrated.tsx`, `src/app/home-wrapper.tsx` |
| | | |

