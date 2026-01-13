# Next.js Migration Plan

## Executive Summary

This document outlines a comprehensive migration strategy from the current React + Vite + Express architecture to Next.js 14+ with App Router. The migration is estimated at **4-6 weeks** for a complete transition.

---

## Current Architecture Assessment

### Frontend (React + Vite)
- **85 page components** in `client/src/pages/`
- **138 reusable components** in `client/src/components/`
- **Routing**: Wouter (client-side)
- **State Management**: TanStack Query v5
- **Styling**: Tailwind CSS + shadcn/ui
- **Build Tool**: Vite

### Backend (Express.js)
- **50+ API routes** in `server/routes.ts` and `server/routes/`
- **PostgreSQL** with Drizzle ORM
- **Session-based auth** with Passport.js
- **External integrations**: Stripe, ImageKit, Gemini AI, OpenAI, Resend

### Key Features Requiring Special Attention
1. Parameterized vertical routes (`/:vertical/search`, `/:vertical/vehicle/:id`)
2. AI-powered features (Gemini Vision, OpenAI)
3. Real-time dealer dashboard
4. Session-based authentication with OAuth
5. Image optimization pipeline (ImageKit CDN)
6. SEO-critical pages with structured data

---

## Migration Strategy: Phased Approach

### Phase 1: Foundation Setup (Week 1)
**Goal**: Create Next.js project structure alongside existing code

#### Tasks
1. **Initialize Next.js 14+ project**
   ```bash
   npx create-next-app@latest nextjs-app --typescript --tailwind --app --src-dir
   ```

2. **Configure shared dependencies**
   - Copy `shared/schema.ts` to new project
   - Set up Drizzle ORM connection
   - Configure environment variables

3. **Port shadcn/ui components**
   - Copy `client/src/components/ui/` to `nextjs-app/src/components/ui/`
   - Update import paths
   - Verify Tailwind configuration matches

4. **Set up authentication**
   - Implement NextAuth.js with existing providers (Google, Apple)
   - Migrate session handling from express-session
   - Create auth middleware for API routes

#### Deliverables
- Working Next.js skeleton with auth
- Shared types and schemas
- UI component library ported

---

### Phase 2: API Routes Migration (Week 2)
**Goal**: Migrate Express routes to Next.js API routes

#### Route Structure Mapping

| Express Route | Next.js Route |
|--------------|---------------|
| `GET /api/vehicles` | `app/api/vehicles/route.ts` |
| `GET /api/vehicles/:id` | `app/api/vehicles/[id]/route.ts` |
| `GET /api/:vertical-types` | `app/api/[vertical]-types/route.ts` |
| `POST /api/auth/login` | NextAuth.js handlers |
| `GET /api/dealers/:id` | `app/api/dealers/[id]/route.ts` |

#### Priority API Routes (Critical Path)
1. `/api/auth/*` - Authentication
2. `/api/vehicles/*` - Vehicle search and details
3. `/api/dealers/*` - Dealer information
4. `/api/[vertical]-types` - Type definitions per vertical
5. `/api/manufacturers/*` - Manufacturer data

#### Database Layer
- Keep Drizzle ORM as-is (framework-agnostic)
- Create `lib/db.ts` with connection pooling for serverless
- Implement connection caching for Vercel/Replit deployment

---

### Phase 3: Core Pages Migration (Week 3)
**Goal**: Migrate high-traffic pages with SSR/SSG optimization

#### Page Priority Order

**Tier 1 - High SEO Impact (Server Components)**
| Current Path | Next.js Path | Rendering |
|-------------|--------------|-----------|
| `/` | `app/page.tsx` | SSG |
| `/rv`, `/boat`, `/auto`, etc. | `app/[vertical]/page.tsx` | ISR (1hr) |
| `/:vertical/vehicle/:id` | `app/[vertical]/vehicle/[id]/page.tsx` | ISR (15min) |
| `/:vertical/search` | `app/[vertical]/search/page.tsx` | SSR |
| `/:vertical/dealers/:id` | `app/[vertical]/dealers/[id]/page.tsx` | ISR (1hr) |

**Tier 2 - User-Interactive (Client Components)**
| Current Path | Next.js Path | Notes |
|-------------|--------------|-------|
| `/login`, `/signup` | `app/(auth)/login/page.tsx` | Client component |
| `/account` | `app/account/page.tsx` | Protected route |
| `/:vertical/vehiscore/*` | `app/[vertical]/vehiscore/[...slug]/page.tsx` | Client-heavy |

**Tier 3 - Admin/Dashboard**
| Current Path | Next.js Path | Notes |
|-------------|--------------|-------|
| `/admin/*` | `app/admin/[...slug]/page.tsx` | Protected, client-heavy |
| `/dealer/dashboard` | `app/dealer/dashboard/page.tsx` | Protected |

---

### Phase 4: Feature Migration (Week 4)
**Goal**: Port remaining features and optimize

#### Component Migration Strategy

**Server Components (default)**
- Static content pages
- SEO-critical metadata
- Data fetching components
- Layout wrappers

**Client Components ('use client')**
- Interactive forms
- Real-time updates
- Browser-only APIs (localStorage, geolocation)
- Event handlers

#### Feature-Specific Considerations

1. **Vehicle Search Page**
   - Filter sidebar: Client Component
   - Vehicle grid: Server Component with streaming
   - Pagination: Client Component for URL state

2. **Vehiscore Quiz**
   - Entire quiz flow: Client Component
   - Results calculation: API route or Server Action

3. **AI Chatbot**
   - Keep as Client Component with streaming API

4. **Image Optimization**
   - Replace manual ImageKit URLs with `next/image`
   - Configure ImageKit as external image domain
   - Keep smart cropping transformations

---

### Phase 5: Testing & Optimization (Week 5)
**Goal**: Ensure parity and optimize performance

#### Testing Checklist
- [ ] All routes return correct responses
- [ ] Authentication flows work
- [ ] SEO metadata renders correctly
- [ ] Image optimization functions
- [ ] Forms submit correctly
- [ ] Search filters persist in URL
- [ ] Mobile responsiveness maintained

#### Performance Optimizations
1. **Static Generation**
   - Generate all vertical home pages at build time
   - Pre-render popular vehicle detail pages

2. **Incremental Static Regeneration**
   - Vehicle details: revalidate every 15 minutes
   - Dealer profiles: revalidate every hour
   - Manufacturer pages: revalidate every 4 hours

3. **Streaming**
   - Use Suspense for vehicle search results
   - Stream AI-generated content

---

### Phase 6: Deployment & Cutover (Week 6)
**Goal**: Deploy and transition traffic

#### Deployment Strategy
1. Deploy Next.js app to Replit (production)
2. Configure custom domain
3. Set up monitoring (same as current)
4. Gradual traffic migration with feature flags

---

## File Structure Mapping

```
Current Structure                    Next.js Structure
==================                   ==================
client/src/                          src/
├── pages/                           ├── app/
│   ├── Home.tsx                     │   ├── page.tsx
│   ├── Login.tsx                    │   ├── (auth)/
│   │                                │   │   ├── login/page.tsx
│   │                                │   │   └── signup/page.tsx
│   ├── rv/                          │   ├── [vertical]/
│   │   ├── RVHome.tsx               │   │   ├── page.tsx
│   │   ├── Search.tsx               │   │   ├── search/page.tsx
│   │   ├── BuyersGuide.tsx          │   │   ├── buyers-guide/page.tsx
│   │   └── VehicleDetail.tsx        │   │   └── vehicle/[id]/page.tsx
│   ├── admin/                       │   ├── admin/
│   │   └── ...                      │   │   └── [...slug]/page.tsx
│   └── ...                          │   └── ...
├── components/                      ├── components/
│   ├── ui/                          │   ├── ui/
│   ├── Header.tsx                   │   ├── Header.tsx
│   └── ...                          │   └── ...
├── hooks/                           ├── hooks/
├── lib/                             ├── lib/
└── index.css                        └── globals.css

server/                              src/app/api/
├── routes.ts                        ├── vehicles/route.ts
├── routes/                          ├── dealers/[id]/route.ts
│   ├── collectionBoxes.ts           ├── collection-boxes/route.ts
│   └── ...                          └── ...
├── services/                        src/lib/services/
│   └── ...                          └── ...
shared/                              src/shared/
└── schema.ts                        └── schema.ts
```

---

## Key Technical Decisions

### 1. App Router vs Pages Router
**Decision**: App Router (Next.js 14+)

**Reasons**:
- Better SEO with Server Components
- Streaming and Suspense support
- Simplified data fetching
- Future-proof architecture

### 2. Data Fetching Pattern
**Decision**: Hybrid approach

- **Server Components**: Direct database queries via Drizzle
- **Client Components**: TanStack Query (keep existing hooks)
- **Mutations**: Server Actions for forms

### 3. Authentication
**Decision**: NextAuth.js v5

- Migrate from Passport.js
- Keep Google and Apple OAuth providers
- Session stored in database (PostgreSQL)

### 4. Image Handling
**Decision**: next/image with ImageKit loader

```typescript
// next.config.js
images: {
  remotePatterns: [
    { hostname: 'ik.imagekit.io' }
  ],
  loader: 'custom',
  loaderFile: './image-loader.ts'
}
```

### 5. Styling
**Decision**: Keep current setup

- Tailwind CSS (no changes needed)
- shadcn/ui components (minor path updates)
- CSS variables for theming

---

## Risk Mitigation

### High Risk Areas

1. **Parameterized Routes**
   - Current: `/:vertical/search`
   - Next.js: `app/[vertical]/search/page.tsx`
   - **Risk**: Slug validation needed
   - **Mitigation**: Create middleware to validate vertical slugs

2. **Session Authentication**
   - Current: express-session with PostgreSQL
   - Next.js: NextAuth.js sessions
   - **Risk**: User sessions lost during migration
   - **Mitigation**: Parallel auth systems during transition

3. **Real-time Features**
   - Current: WebSocket connections
   - **Risk**: May need different approach
   - **Mitigation**: Use Server-Sent Events or polling initially

4. **Third-party Integrations**
   - Stripe, ImageKit, AI APIs
   - **Risk**: API key handling changes
   - **Mitigation**: Test each integration individually

---

## Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Time to First Byte (TTFB) | ~500ms | <200ms |
| Largest Contentful Paint (LCP) | ~3s | <2.5s |
| First Input Delay (FID) | ~100ms | <100ms |
| SEO Score | ~85 | 95+ |
| Build Time | N/A | <5 min |

---

## Rollback Plan

1. Keep current codebase fully functional
2. Use feature flags for gradual rollout
3. DNS-based traffic switching
4. 48-hour parallel running period
5. One-click rollback via DNS

---

## Resource Requirements

- **Development Time**: 4-6 weeks
- **Testing Time**: 1-2 weeks
- **Parallel Infrastructure**: Required during transition
- **External Dependencies**: None (all current deps compatible)

---

## Next Steps

1. [ ] Review and approve migration plan
2. [ ] Set up Next.js project in new branch
3. [ ] Begin Phase 1: Foundation Setup
4. [ ] Schedule weekly progress reviews

---

*Document Created: December 9, 2025*
*Last Updated: December 9, 2025*
