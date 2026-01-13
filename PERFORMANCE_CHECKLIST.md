# Performance & Quality Checklist

Use this checklist throughout development to ensure the site is fast, error-free, and production-ready.

---

## 1. Code Quality

### TypeScript/LSP Errors
- [ ] Zero LSP diagnostics across all files
- [ ] No TypeScript compilation errors
- [ ] No unused imports or variables

### Code Organization
- [ ] No files exceeding 500 lines (except generated/schema files)
- [ ] Components properly split into logical files
- [ ] Shared utilities in `/lib` or `/utils` folders
- [x] **Resolved**: Admin pages now lazy loaded with route-based code splitting

### Console Errors
- [ ] No JavaScript errors in browser console
- [ ] No unhandled promise rejections
- [ ] No React key warnings
- [ ] No missing prop warnings

---

## 2. Database Performance

### Query Optimization
- [ ] All list queries use proper indexes
- [ ] No N+1 query patterns
- [ ] Pagination on all list endpoints
- [ ] Case-insensitive comparisons use `LOWER()` or `ILIKE`

### Caching Strategy
- [ ] All expensive queries cached (stats, counts, aggregations)
- [ ] Cache TTL appropriate for data freshness needs:
  - Stats/Counts: 5 minutes
  - Filter Options: 30 minutes  
  - Vehicle Details: 10 minutes
  - IP Geolocation: 24 hours
  - AI Results: 6-24 hours
- [ ] Cache invalidation on data changes

### Query Monitoring
- [x] No queries exceeding 500ms (check `/api/admin/slow-queries`)
- [x] Database connection pool properly sized (max=20, idle=20s, connect=5s)
- [x] Slow query logging enabled (logs queries >500ms)

---

## 3. Frontend Performance

### Bundle Size
- [x] Lazy loading for admin pages and large components (React.lazy() + Suspense)
- [x] Code splitting for route-based chunks (Admin, VehicleDetail, Research pages, etc.)
- [x] Tree shaking enabled (Vite default)
- [ ] No duplicate dependencies

### Data Fetching
- [ ] TanStack Query `staleTime` set appropriately (5+ minutes for static data)
- [ ] Loading states for all queries
- [ ] Error boundaries for failed requests
- [ ] Parallel queries where independent

### Rendering
- [x] Images use lazy loading (`loading="lazy"`)
- [x] Images served through CDN (ImageKit)
- [x] Virtualized lists for 50+ items (VirtualizedVehicleGrid component with react-window v2)
- [ ] No layout shifts (CLS optimization)
- [x] Skeleton loaders for perceived performance
- [x] Progressive image loading with shimmer effect
- [x] Prefetching vehicle details on hover

### Memory
- [ ] No memory leaks (cleanup in useEffect)
- [ ] WebSocket connections properly closed
- [ ] Event listeners removed on unmount

---

## 4. API Performance

### Response Times (Targets)
- [ ] Homepage: < 500ms total
- [ ] Search results: < 300ms
- [ ] Vehicle detail: < 500ms
- [ ] Autocomplete: < 100ms
- [ ] Static endpoints: < 50ms

### Rate Limiting
- [ ] Public endpoints protected
- [ ] Admin endpoints behind auth

### Compression
- [x] Gzip/Brotli enabled
- [ ] JSON responses minimized

### HTTP Caching
- [x] Cache-Control headers on static endpoints:
  - RV Types: `max-age=1800` (30 minutes)
  - RV Makes: `max-age=1800` (30 minutes)
  - Inventory Counts: `max-age=300` (5 minutes)
  - Platform Stats: `max-age=300` (5 minutes)

### Offline Support
- [x] Service Worker registered for production
- [x] Cache-first strategy for fonts and images
- [x] Network-first strategy for API calls
- [x] Stale-while-revalidate for static assets

---

## 5. Image Optimization

### CDN Usage
- [ ] All vehicle images through `getOptimizedImageUrl()`
- [ ] No direct external image URLs
- [ ] Proper size variants (thumbnail, card, large, full)

### Format
- [ ] WebP auto-conversion enabled
- [ ] Appropriate quality settings
- [ ] Responsive images with srcset

---

## 6. Error Handling

### Backend
- [ ] All routes have try/catch
- [ ] Proper HTTP status codes
- [ ] Meaningful error messages
- [ ] Error logging to console/file

### Frontend
- [ ] Toast notifications for errors
- [ ] Retry logic for transient failures
- [ ] Fallback UI for failed states
- [ ] 404 page for missing routes

---

## 7. Security

- [ ] No secrets in client code
- [ ] CSRF protection enabled
- [ ] Rate limiting on auth endpoints
- [ ] SQL injection prevention (parameterized queries)
- [ ] XSS prevention (React default escaping)

---

## 8. SEO & Accessibility

### SEO
- [ ] Unique title tags per page
- [ ] Meta descriptions set
- [ ] Open Graph tags for social sharing
- [ ] Semantic HTML structure
- [ ] Sitemap generated

### Accessibility
- [ ] All images have alt text
- [ ] Keyboard navigation works
- [ ] Focus indicators visible
- [ ] Color contrast meets WCAG

---

## Quick Audit Commands

```bash
# Check for LSP errors
npx tsc --noEmit

# Check bundle size
npm run build -- --report

# Find large files
find client/src -name "*.tsx" -size +50k

# Check for console.log statements
grep -r "console.log" client/src --include="*.tsx" | wc -l

# Check database slow queries
curl http://localhost:5000/api/admin/system-health/database
```

---

## Current Status (Last Updated: Dec 6, 2025)

### Issues Resolved
1. ~~**Admin.tsx too large**~~: Now lazy loaded with route-based code splitting
2. **Mixed case verticals**: Fixed - now using case-insensitive queries
3. **Initial load slow**: Fixed with HTTP caching and lazy loading

### Optimizations Applied
- Multi-tier caching (NodeCache) for all stats endpoints
- ImageKit CDN for all vehicle images
- TanStack Query with 5-minute staleTime
- Database indexes on frequently queried columns
- Parallel queries for homepage stats
- **Service Worker** (`client/public/sw.js`): Offline caching with cache-first for fonts/images, network-first for API, stale-while-revalidate for static assets
- **Prefetching on Hover**: Vehicle detail pages prefetch on card hover (`VehicleCard.tsx`)
- **Progressive Image Loading**: Shimmer placeholder effect with blur-up transition on image load
- **Gzip Compression**: Server-side compression enabled for all responses
- **Route-Based Code Splitting**: Admin pages, VehicleDetailPage, Research pages, and secondary routes use React.lazy() + Suspense
- **HTTP Cache-Control Headers**: Static API endpoints return browser-cacheable responses (5-30 minute TTL)
- **react-window Package**: Installed for virtualized list implementation (pending integration)
- **Web Vitals Monitoring** (`client/src/lib/webVitals.ts`): LCP, FID, CLS, FCP, TTFB tracking with performance ratings
- **JSON-LD Structured Data** (`client/src/components/VehicleStructuredData.tsx`): Vehicle schema markup for SEO rich snippets
- **Search Results Caching** (`client/src/lib/searchCache.ts`): SessionStorage caching for back-button optimization
- **Slow Query Logging** (`server/slowQueryLogger.ts`): Logs queries >500ms with admin endpoint `/api/admin/slow-queries`
- **Database Connection Pooling**: Optimized with max=20 connections, 20s idle timeout, 5s connection timeout

### Performance Metrics (Cached)
- Homepage load: ~200ms
- Search results: ~150ms
- Vehicle detail: ~1100ms (includes similar vehicles)
- Inventory counts: ~50ms (cached)
- Platform stats: ~50ms (cached)

### Bundle Analysis (Dec 6, 2025)
- Main bundle: 1,120 kB (gzip: 323 kB) - includes React, TanStack Query, UI components
- Admin bundle: 1,045 kB (gzip: 248 kB) - lazy loaded, only for admin users
- Recharts: 349 kB (gzip: 97 kB) - lazy loaded with chart components
- All other chunks: <50 kB each

### Pending Optimizations
- [x] Virtualized lists for search results (VirtualizedVehicleGrid component using react-window v2)
- [x] Above-the-fold image preloading with `<link rel="preload">` (Homepage + Search Results)
- [x] Bundle size analysis and optimization (analyzed - main bundle needs optimization)
- [x] Web Vitals monitoring (LCP, FID, CLS, FCP, TTFB)
- [x] JSON-LD structured data for vehicle pages
- [x] Search results sessionStorage caching
- [x] Slow database query logging with admin dashboard
- [ ] Infinite scroll implementation for search results
- [ ] Server-side rendering for SEO-critical pages
- [ ] CDN for static JS/CSS bundles
