# Multi-Vertical Vehicle Search Platform

## Overview
This platform is a multi-vertical vehicle marketplace for RVs, boats, cycles, ATVs, autos, and snowmobiles. It provides a rich user experience for browsing and searching listings and efficient inventory management for sellers. The project utilizes a parameterized route architecture (`/:vertical/search`) to serve all vehicle types from a single codebase, enabling vertical-specific content, SEO, and features. The goal is a professional, responsive platform with comprehensive filtering, detailed vehicle pages, and a complete private seller listing system, targeting significant market growth.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
The platform features Material Design with a custom HSL-based color palette, responsive design, and IP geolocation. Key elements include SEO-optimized breadcrumbs, a 4-column vehicle grid, sticky filter sidebar, full-screen image lightbox, and user engagement features like "Similar Vehicles," "Great Deal" badges, "Popular Searches," and "Recently Viewed" carousels. Informational pages (Dealers, Articles, Financing, Discover, Buyers Guide) use horizontal banner ad zones via `HeroAdSection` + `AdZone` components instead of static hero sections, enabling monetization through the advertising system. Home pages with search cards retain hero sections with 400px mobile / 500px desktop height. Hero typography is standardized: headlines use `text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4`, sublines use `text-lg md:text-xl text-white/90 max-w-3xl mx-auto`. It includes an interactive dealer directory map, AI-powered manufacturer pages, a 5-step private seller listing system, a "Build My Deal" financing module, a comprehensive dealer dashboard, and public dealer self-registration. AI-powered search result summaries via Google Gemini provide comprehensive insights. Vehicle Detail Pages feature semantically relevant category icons and automatic JSON specification parsing. Map views utilize responsive clustering and dynamic bounds filtering. Intelligent mileage visibility automatically hides odometer readings for non-motorized vehicles. Admin functionalities include paginated vehicle management, dynamic field visibility across verticals, and a Data Quality tab with real-time normalization. Featured collection boxes offer Amazon-style curated vehicle displays on the homepage and vertical pages. Recent enhancements include quick filters, no results guidance, search breadcrumbs, scroll position preservation, and filter persistence. Users can also save vehicles to a dedicated `/saved` page.

### Technical Implementations
The project is a monorepo with a Next.js 16+ frontend (TypeScript, React 18, Wouter, TanStack Query, shadcn/ui, Tailwind CSS) and an Express.js backend (TypeScript, ESM). PostgreSQL (Neon Database, Drizzle ORM/Kit) is the primary database, with Zod for validation. Authentication uses NextAuth.js with credentials and Google OAuth, alongside session-based `express-session` for the Express backend.

Key technical aspects include a centralized `useLocationDetection` hook with caching, multi-tiered in-memory caching with automatic invalidation and a monitoring UI, and a 9-system monitoring dashboard. All vehicle images use the standard `next/image` component for optimal performance and clarity, avoiding aggressive CDN sharpening. A server-side image sorting system ensures consistent image ordering using a hybrid approach with pattern matching and an AI failsafe (Google Gemini Vision). Vertical-aware autocomplete functionality is implemented, and keyword search uses case-insensitive LIKE queries and geocoded coordinates. The inventory feed system supports various feed types with fuzzy-matching normalization and saved searches, integrating with an external scraper API and a Global Field Mapping System. A hybrid RBAC system controls admin module access. An on-site SEO management system includes Meta Tag Templates, 301/302 Redirects, 404 Monitoring, and Content Tools. A Search Query Tracking System persists all search queries for analytics.

The Next.js application includes a complete import processor for vehicle inventory with retry logic, field mapping, data sanitization, two-tier dealer mapping, vehicle upsert logic, import cancellation, progress tracking, multi-vertical classification, and automatic normalization. Security hardening includes `NEXTAUTH_SECRET` requirement, a dual authentication system, centralized HTML sanitization with DOMPurify for XSS protection, and proper error documentation.

A comprehensive Image Management System (`/admin/seo/images`) tracks, scans, optimizes, and purges images, categorizing them and associating them with verticals. An ImageKit CDN Remote-Origin Proxy securely serves dealer-hosted images through ImageKit CDN using URL validation, hostname allowlists, predefined transformation presets, rate limiting, and a `SmartImage` React component. The system includes automatic ImageKit failure detection with fallback to direct image loading - when CDN proxy fails, images load directly from the source while failures are reported to the admin dashboard. The ImageKit CDN Failures Monitor (`/admin` → System → Images) provides real-time alerts with domain statistics, failure counts, and one-click domain whitelisting buttons.

### Feature Specifications
The core architecture uses parameterized routes (`/:vertical/`) and a centralized vertical configuration system for code reusability, SEO, and content customization. A complete suite of Research pages (Buyers Guide, Explore, Pricing Tools, Reviews) offers vertical-specific content.

### System Design Choices
Emphasizes mobile-first, responsive design. Error handling includes a dev error overlay, 404 page, and toast notifications. Performance optimizations include comprehensive database indexing, multi-tiered in-memory caching, advanced Sharp-based image optimization, and frontend optimizations like native lazy loading. The Next.js migration leverages Server Components, Server Actions, streaming, and Suspense for enhanced performance and SEO.

The platform includes an AI-powered Vehiscore™ Matching System for user-vehicle matching, an AI Support Chatbot via Google Gemini, and a Facebook Ads Manager Module for ad management, performance scoring, and AI-powered insights using OpenAI GPT-4o-mini. A CRM Integration API provides access to dealer inventory for external systems.

Product Detail Pages (`/products/[id]`) feature an AI-powered "Where to Buy" section that uses Google Gemini to generate shopping recommendations. This includes multiple retailer options with pricing, ratings, shipping info, availability, pros/cons, and recommendation badges (Best Value, Best Overall). The section also displays price range summaries and buying tips specific to each product type.

A Popular Searches Management System (`/admin/popular-searches`) allows for managing curated search suggestions, including zone-based assignment, dual-zone display, click tracking, date scheduling, and AI generation of trending searches.

A Content Management System supports 570+ articles imported from the SearchShop legacy site with full article detail pages at `/:vertical/article/:slug`. Articles include vertical-specific content (RV, boat, auto, ATV, snowmobile), SEO metadata, and featured images migrated to ImageKit CDN (511 images) with Unsplash placeholders (59 images) for unavailable source images. The article API endpoint (`/api/articles/[id]`) supports lookup by both UUID and slug.

A comprehensive Visitor Tracking & Lead Scoring System captures user engagement across the platform. It uses three database tables: `visitor_sessions` (session-level tracking with device/browser info, UTM parameters, referrer data), `visitor_activity` (event-level tracking for page views, vehicle views, searches, filter use, contact clicks), and `visitor_profiles` (cross-session visitor recognition and lifetime aggregation). The system implements automatic lead scoring (0-100 scale) based on engagement signals with purchase intent classification (low/medium/high/very_high) and buyer stage determination (awareness/research/consideration/decision). The `useVisitorTracking` hook provides tracking methods for all key events, with a `VisitorTrackingProvider` context wrapper for app-wide access. Form submissions can access visitor data via `useVisitorTrackingContext` for lead enrichment.

## External Dependencies

**UI Component Libraries:** Radix UI, Embla Carousel, cmdk, lucide-react, date-fns.
**Mapping:** Leaflet, React-Leaflet (OpenStreetMap).
**Form Handling:** React Hook Form, @hookform/resolvers, Zod.
**Styling & Design:** Tailwind CSS, PostCSS, class-variance-authority (cva), clsx, tailwind-merge.
**Build Process:** Vite, esbuild.
**Database:** PostgreSQL, Neon Database, Drizzle ORM, Drizzle Kit.
**Authentication:** express-session, connect-pg-simple, bcrypt, NextAuth.js, Passport (Google OAuth, Apple OAuth).
**Email Service:** Resend.
**Image Processing:** Sharp, ImageKit CDN.
**Payment Gateway:** Stripe.
**AI:** Google Gemini AI, OpenAI GPT-4o-mini.
**Stock Images:** Unsplash.
**Scraper API:** https://ss-scraper.replit.app (supports direct URL endpoint `/api/feed/direct-url` for reliable Google Cloud Storage access that bypasses app cold starts).

## Improvement Backlog

### Security Improvements (High Priority)
| Issue | Location | Risk | Status |
|-------|----------|------|--------|
| SQL injection potential | `autocomplete/route.ts`, `dealers/route.ts` | Medium | COMPLETED - Added input validation utilities |
| Image proxy SSRF risk | `image-proxy/route.ts`, `imagePolicy.ts` | Medium | COMPLETED - Added SSRF protection (blocked internal IPs, dangerous schemes, URL length limits) |
| Rate limiting | Middleware | Medium | COMPLETED - Already implemented (100 req/15min API, 10 req/15min auth) |

### Code Quality (Medium Priority)
| Issue | Count | Status |
|-------|-------|--------|
| `console.log` statements | ~46 remaining | COMPLETED - Reduced from ~250+ to ~46 (admin-only debug logs) |
| `any` TypeScript types | ~500+ | IN PROGRESS - Fixed critical API routes (vehicles, count, similar, by-ids, search/insights) with proper types; shared interfaces in `src/lib/types/search-insights.ts` |
| Legacy pages (`pages-legacy/`) | 78 files | IN PROGRESS - Full migration planned. See `nextjs-app/LEGACY_MIGRATION_TRACKER.md` for detailed status |

### Image & Asset Issues (Medium Priority)
| Issue | Impact | Status |
|-------|--------|--------|
| `assets.searchshop.com` 403 errors | Broken article images | COMPLETED - All 569 articles migrated to ImageKit, dead code removed |
| Hardcoded video URLs | Maintenance burden | COMPLETED - Already using local /public paths (no external URLs) |
| Inconsistent image optimization | Performance | IN PROGRESS - SmartImage used in key components (vehicle-card, TopDealsCarousel); App Router pages use next/image directly for simpler cases |

### Performance Optimizations (Medium Priority)
| Area | Status |
|------|--------|
| Skeleton loaders | COMPLETED - Centralized in Skeletons.tsx, standardized across pages |
| Bundle size audit | CONFIGURED - Run `npm run analyze` in nextjs-app (uses @next/bundle-analyzer) |
| Database indexes | COMPLETED - Comprehensive indexes already defined in schema |

### Error Handling (Lower Priority)
| Issue | Status |
|-------|--------|
| Error logging via console.error | CONFIGURED - Sentry SDK installed with client, server, edge configs; requires SENTRY_DSN to activate |
| User-facing error messages | COMPLETED - Good 404 and error pages already exist |

### Technical Debt
| Item | Status |
|------|--------|
| Phone masking duplication | COMPLETED - Extracted to shared utility |
| SignInPromptBanner TODO | COMPLETED - Fixed session check |
| Debug console.logs | COMPLETED - Removed from App Router files |