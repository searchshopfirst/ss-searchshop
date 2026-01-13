# Next.js Full Migration Plan - Clean Architecture Rewrite

## Overview

This document outlines a complete migration from the current React + Vite + Express architecture to a modern Next.js 14+ App Router architecture. The goal is a clean, maintainable codebase with improved performance, SEO, and developer experience.

**Current Stack:** React 18 + Vite + Express.js + Drizzle ORM + PostgreSQL
**Target Stack:** Next.js 14+ (App Router) + Server Components + Server Actions + Drizzle ORM + PostgreSQL

**Estimated Duration:** 6-8 weeks
**Risk Level:** Medium (gradual rollout mitigates risk)

---

## Target Architecture

```
nextjs-app/
├── src/
│   ├── app/                          # App Router
│   │   ├── (marketing)/              # Public marketing pages
│   │   │   ├── page.tsx              # Homepage
│   │   │   ├── [vertical]/           # RV, Boat, Cycle, etc.
│   │   │   │   ├── page.tsx          # Vertical landing
│   │   │   │   ├── search/page.tsx   # Search results
│   │   │   │   └── vehicle/[id]/     # Vehicle details
│   │   │   ├── dealers/              # Dealer directory
│   │   │   └── manufacturers/        # Manufacturer pages
│   │   │
│   │   ├── (auth)/                   # Authentication pages
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── layout.tsx            # Auth layout (centered cards)
│   │   │
│   │   ├── (dashboard)/              # Protected user area
│   │   │   ├── dashboard/page.tsx    # User dashboard
│   │   │   ├── saved-searches/       # Saved searches management
│   │   │   ├── saved-vehicles/       # Favorited vehicles
│   │   │   ├── deals/                # Build My Deal history
│   │   │   ├── appointments/         # Scheduled appointments
│   │   │   └── layout.tsx            # Dashboard layout with sidebar
│   │   │
│   │   ├── (admin)/                  # Admin panel (RBAC protected)
│   │   │   ├── admin/
│   │   │   │   ├── page.tsx          # Admin dashboard
│   │   │   │   ├── vehicles/         # Vehicle management
│   │   │   │   ├── dealers/          # Dealer management
│   │   │   │   ├── users/            # User management
│   │   │   │   ├── seo/              # SEO management
│   │   │   │   ├── monitoring/       # System monitoring
│   │   │   │   ├── facebook/         # Facebook Ads Manager
│   │   │   │   └── normalization/    # Data normalization
│   │   │   └── layout.tsx            # Admin layout with nav
│   │   │
│   │   ├── api/                      # API Routes (REST endpoints)
│   │   │   ├── auth/                 # NextAuth.js handlers
│   │   │   ├── vehicles/             # Vehicle CRUD
│   │   │   ├── dealers/              # Dealer CRUD
│   │   │   ├── search/               # Search & autocomplete
│   │   │   ├── user/                 # User actions
│   │   │   ├── admin/                # Admin endpoints
│   │   │   ├── facebook/             # Facebook Ads API
│   │   │   ├── chat/                 # Real-time chat
│   │   │   └── webhooks/             # External webhooks
│   │   │
│   │   ├── layout.tsx                # Root layout
│   │   ├── not-found.tsx             # 404 page
│   │   ├── error.tsx                 # Error boundary
│   │   └── globals.css               # Global styles
│   │
│   ├── components/                   # Reusable components
│   │   ├── ui/                       # shadcn/ui components
│   │   ├── vehicles/                 # Vehicle-related components
│   │   ├── dealers/                  # Dealer components
│   │   ├── search/                   # Search components
│   │   ├── forms/                    # Form components
│   │   ├── layout/                   # Layout components
│   │   └── admin/                    # Admin components
│   │
│   ├── lib/                          # Core libraries
│   │   ├── db/                       # Database layer
│   │   │   ├── index.ts              # Drizzle client
│   │   │   ├── schema.ts             # Database schema
│   │   │   └── queries/              # Query functions
│   │   │       ├── vehicles.ts
│   │   │       ├── dealers.ts
│   │   │       ├── users.ts
│   │   │       └── ...
│   │   │
│   │   ├── auth/                     # Authentication
│   │   │   ├── config.ts             # NextAuth.js config
│   │   │   ├── providers.ts          # OAuth providers
│   │   │   └── rbac.ts               # Role-based access control
│   │   │
│   │   ├── services/                 # Business logic services
│   │   │   ├── facebook/             # Facebook Ads service
│   │   │   ├── ai/                   # AI services (Gemini, OpenAI)
│   │   │   ├── email/                # Email service (Resend)
│   │   │   ├── images/               # Image processing
│   │   │   ├── search/               # Search service
│   │   │   └── normalization/        # Data normalization
│   │   │
│   │   ├── actions/                  # Server Actions
│   │   │   ├── vehicles.ts           # Vehicle mutations
│   │   │   ├── dealers.ts            # Dealer mutations
│   │   │   ├── user.ts               # User mutations
│   │   │   └── admin.ts              # Admin mutations
│   │   │
│   │   ├── utils/                    # Utility functions
│   │   │   ├── formatting.ts
│   │   │   ├── validation.ts
│   │   │   ├── images.ts
│   │   │   └── geo.ts
│   │   │
│   │   └── config/                   # Configuration
│   │       ├── verticals.ts          # Vertical definitions
│   │       ├── constants.ts
│   │       └── env.ts                # Environment validation
│   │
│   ├── hooks/                        # Custom React hooks
│   │   ├── use-auth.ts
│   │   ├── use-location.ts
│   │   ├── use-search.ts
│   │   └── ...
│   │
│   └── types/                        # TypeScript definitions
│       ├── vehicles.ts
│       ├── dealers.ts
│       ├── api.ts
│       └── ...
│
├── drizzle/                          # Database migrations
│   └── migrations/
│
├── public/                           # Static assets
│
├── next.config.mjs                   # Next.js configuration
├── tailwind.config.ts                # Tailwind configuration
├── drizzle.config.ts                 # Drizzle configuration
└── package.json
```

---

## Phase 1: Foundation (Week 1)

### 1.1 Project Setup

**Tasks:**
- [ ] Initialize clean Next.js 14+ project with App Router
- [ ] Configure TypeScript with strict mode
- [ ] Set up Tailwind CSS with design system
- [ ] Install and configure shadcn/ui components
- [ ] Set up ESLint and Prettier

**Code Pattern - next.config.mjs:**
```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'ik.imagekit.io' },
    ],
  },
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
  },
};

export default nextConfig;
```

### 1.2 Database Layer

**Tasks:**
- [ ] Set up Drizzle ORM with PostgreSQL (Neon)
- [ ] Copy and validate schema from shared/schema.ts
- [ ] Create database connection pool
- [ ] Set up query helper functions
- [ ] Configure migrations

**Code Pattern - lib/db/index.ts:**
```typescript
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql, { schema });

// Type-safe query helper
export async function query<T>(
  fn: (db: typeof db) => Promise<T>
): Promise<T> {
  try {
    return await fn(db);
  } catch (error) {
    console.error('[DB Error]', error);
    throw error;
  }
}
```

**Code Pattern - lib/db/queries/vehicles.ts:**
```typescript
import { db } from '../index';
import { vehicles, dealers } from '../schema';
import { eq, and, gte, lte, ilike, sql } from 'drizzle-orm';

export async function getVehicles(filters: VehicleFilters) {
  const conditions = [];
  
  if (filters.vertical) {
    conditions.push(eq(vehicles.vertical, filters.vertical));
  }
  if (filters.minPrice) {
    conditions.push(gte(vehicles.advertisedPrice, filters.minPrice));
  }
  // ... more filters
  
  return db.select()
    .from(vehicles)
    .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
    .where(and(...conditions))
    .limit(filters.limit ?? 24)
    .offset(filters.offset ?? 0);
}

export async function getVehicleById(id: string) {
  return db.query.vehicles.findFirst({
    where: eq(vehicles.id, id),
    with: { dealer: true },
  });
}
```

### 1.3 Authentication

**Tasks:**
- [ ] Install and configure NextAuth.js v5
- [ ] Set up credentials provider (email/password)
- [ ] Set up Google OAuth provider
- [ ] Set up Apple OAuth provider
- [ ] Implement session management
- [ ] Create RBAC middleware

**Code Pattern - lib/auth/config.ts:**
```typescript
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { db } from '@/lib/db';
import bcrypt from 'bcrypt';

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db),
  providers: [
    Credentials({
      credentials: {
        email: { type: 'email' },
        password: { type: 'password' },
      },
      async authorize(credentials) {
        const user = await db.query.users.findFirst({
          where: eq(users.email, credentials.email as string),
        });
        
        if (!user || !user.password) return null;
        
        const valid = await bcrypt.compare(
          credentials.password as string,
          user.password
        );
        
        return valid ? user : null;
      },
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      session.user.id = user.id;
      session.user.role = user.role;
      return session;
    },
  },
});
```

**Code Pattern - lib/auth/rbac.ts:**
```typescript
import { auth } from './config';
import { redirect } from 'next/navigation';

type Permission = 'vehicles:read' | 'vehicles:write' | 'admin:access' | ...;

const rolePermissions: Record<string, Permission[]> = {
  admin: ['vehicles:read', 'vehicles:write', 'admin:access', ...],
  dealer: ['vehicles:read', 'dealer:manage'],
  user: ['vehicles:read'],
};

export async function requireAuth() {
  const session = await auth();
  if (!session) redirect('/login');
  return session;
}

export async function requirePermission(permission: Permission) {
  const session = await requireAuth();
  const permissions = rolePermissions[session.user.role] ?? [];
  
  if (!permissions.includes(permission)) {
    redirect('/unauthorized');
  }
  
  return session;
}
```

### 1.4 Core Layout

**Tasks:**
- [ ] Create root layout with providers
- [ ] Set up theme provider (dark/light mode)
- [ ] Create header component
- [ ] Create footer component
- [ ] Set up toast notifications
- [ ] Configure metadata

**Code Pattern - app/layout.tsx:**
```typescript
import { Inter } from 'next/font/google';
import { Providers } from '@/components/providers';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: {
    default: 'SearchShop - Find Your Perfect Vehicle',
    template: '%s | SearchShop',
  },
  description: 'Multi-vertical vehicle marketplace for RVs, boats, motorcycles, ATVs, autos, and snowmobiles.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          <Header />
          <main className="min-h-screen">{children}</main>
          <Footer />
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
```

---

## Phase 2: Vehicle APIs & Pages (Weeks 2-3)

### 2.1 Vehicle Search API

**Endpoints to implement:**
- [ ] `GET /api/vehicles` - Search with filters
- [ ] `GET /api/vehicles/count` - Count results
- [ ] `GET /api/vehicles/[id]` - Vehicle details
- [ ] `GET /api/vehicles/[id]/similar` - Similar vehicles
- [ ] `GET /api/vehicles/[id]/price-history` - Price history
- [ ] `GET /api/vehicles/[id]/market-insights` - Market data
- [ ] `GET /api/search/autocomplete` - Search suggestions
- [ ] `GET /api/search/filters` - Available filter options

**Code Pattern - app/api/vehicles/route.ts:**
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getVehicles, getVehicleCount } from '@/lib/db/queries/vehicles';
import { vehicleSearchSchema } from '@/lib/validation/vehicles';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const filters = vehicleSearchSchema.parse({
      vertical: searchParams.get('vertical'),
      minPrice: searchParams.get('minPrice'),
      maxPrice: searchParams.get('maxPrice'),
      make: searchParams.get('make'),
      model: searchParams.get('model'),
      year: searchParams.get('year'),
      limit: searchParams.get('limit') ?? 24,
      offset: searchParams.get('offset') ?? 0,
      sort: searchParams.get('sort') ?? 'newest',
    });

    const [vehicles, count] = await Promise.all([
      getVehicles(filters),
      getVehicleCount(filters),
    ]);

    return NextResponse.json({ vehicles, count, filters });
  } catch (error) {
    console.error('[Vehicles API]', error);
    return NextResponse.json(
      { error: 'Failed to fetch vehicles' },
      { status: 500 }
    );
  }
}
```

### 2.2 Vehicle Pages

**Pages to implement:**
- [ ] `/(marketing)/[vertical]/page.tsx` - Vertical landing
- [ ] `/(marketing)/[vertical]/search/page.tsx` - Search results
- [ ] `/(marketing)/[vertical]/vehicle/[id]/page.tsx` - Vehicle details

**Code Pattern - app/(marketing)/[vertical]/search/page.tsx:**
```typescript
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { SearchResults } from '@/components/search/search-results';
import { SearchFilters } from '@/components/search/search-filters';
import { SearchResultsSkeleton } from '@/components/search/skeleton';
import { VERTICALS } from '@/lib/config/verticals';

interface SearchPageProps {
  params: Promise<{ vertical: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata({ params }: SearchPageProps) {
  const { vertical } = await params;
  const config = VERTICALS[vertical];
  
  return {
    title: `${config?.plural ?? 'Vehicles'} for Sale`,
    description: `Browse ${config?.plural?.toLowerCase()} for sale. Find great deals on new and used ${vertical}s.`,
  };
}

export default async function SearchPage({ params, searchParams }: SearchPageProps) {
  const { vertical } = await params;
  const filters = await searchParams;
  
  if (!VERTICALS[vertical]) {
    notFound();
  }

  return (
    <div className="container mx-auto py-6">
      <div className="flex gap-6">
        <aside className="w-64 shrink-0">
          <SearchFilters vertical={vertical} filters={filters} />
        </aside>
        <main className="flex-1">
          <Suspense fallback={<SearchResultsSkeleton />}>
            <SearchResults vertical={vertical} filters={filters} />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
```

**Code Pattern - Server Component with Data Fetching:**
```typescript
// components/search/search-results.tsx
import { getVehicles } from '@/lib/db/queries/vehicles';
import { VehicleCard } from '@/components/vehicles/vehicle-card';
import { Pagination } from '@/components/ui/pagination';

interface SearchResultsProps {
  vertical: string;
  filters: Record<string, string | string[] | undefined>;
}

export async function SearchResults({ vertical, filters }: SearchResultsProps) {
  const { vehicles, count } = await getVehicles({
    vertical,
    ...filters,
  });

  if (vehicles.length === 0) {
    return <EmptyState vertical={vertical} />;
  }

  return (
    <>
      <div className="mb-4 text-sm text-muted-foreground">
        {count.toLocaleString()} vehicles found
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehicles.map((vehicle) => (
          <VehicleCard key={vehicle.id} vehicle={vehicle} />
        ))}
      </div>
      <Pagination total={count} perPage={24} />
    </>
  );
}
```

### 2.3 Normalization APIs

**Endpoints to implement:**
- [ ] `GET /api/[vertical]-types` - Types for each vertical
- [ ] `GET /api/[vertical]-makes` - Makes for each vertical
- [ ] `GET /api/[vertical]-models` - Models for each vertical
- [ ] `GET /api/filterable-attributes` - Dynamic filter definitions

---

## Phase 3: User Features (Week 4)

### 3.1 User Dashboard

**Pages to implement:**
- [ ] `/(dashboard)/dashboard/page.tsx` - Overview
- [ ] `/(dashboard)/saved-searches/page.tsx` - Saved searches
- [ ] `/(dashboard)/saved-vehicles/page.tsx` - Favorited vehicles
- [ ] `/(dashboard)/deals/page.tsx` - Build My Deal history
- [ ] `/(dashboard)/appointments/page.tsx` - Appointments

### 3.2 Server Actions for User Mutations

**Code Pattern - lib/actions/user.ts:**
```typescript
'use server';

import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import { savedSearches, savedVehicles } from '@/lib/db/schema';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const saveSearchSchema = z.object({
  name: z.string().min(1).max(100),
  vertical: z.string(),
  filters: z.record(z.unknown()),
  emailAlerts: z.boolean().default(false),
});

export async function saveSearch(formData: FormData) {
  const session = await auth();
  if (!session?.user) {
    return { error: 'Unauthorized' };
  }

  const data = saveSearchSchema.parse({
    name: formData.get('name'),
    vertical: formData.get('vertical'),
    filters: JSON.parse(formData.get('filters') as string),
    emailAlerts: formData.get('emailAlerts') === 'true',
  });

  await db.insert(savedSearches).values({
    userId: session.user.id,
    ...data,
  });

  revalidatePath('/saved-searches');
  return { success: true };
}

export async function toggleSaveVehicle(vehicleId: string) {
  const session = await auth();
  if (!session?.user) {
    return { error: 'Unauthorized' };
  }

  const existing = await db.query.savedVehicles.findFirst({
    where: and(
      eq(savedVehicles.userId, session.user.id),
      eq(savedVehicles.vehicleId, vehicleId)
    ),
  });

  if (existing) {
    await db.delete(savedVehicles).where(eq(savedVehicles.id, existing.id));
  } else {
    await db.insert(savedVehicles).values({
      userId: session.user.id,
      vehicleId,
    });
  }

  revalidatePath(`/vehicle/${vehicleId}`);
  return { saved: !existing };
}
```

### 3.3 User Activity Tracking

**Endpoints to implement:**
- [ ] `POST /api/user/track-view` - Track vehicle views
- [ ] `GET /api/user/recently-viewed` - Get recent views
- [ ] `POST /api/user/track-search` - Track searches

---

## Phase 4: Dealer System (Week 5)

### 4.1 Dealer Directory

**Pages to implement:**
- [ ] `/(marketing)/dealers/page.tsx` - Dealer directory with map
- [ ] `/(marketing)/dealers/[id]/page.tsx` - Dealer profile

### 4.2 Dealer APIs

**Endpoints to implement:**
- [ ] `GET /api/dealers` - List dealers
- [ ] `GET /api/dealers/[id]` - Dealer details
- [ ] `GET /api/dealers/[id]/inventory` - Dealer inventory
- [ ] `GET /api/dealers/[id]/reviews` - Dealer reviews
- [ ] `POST /api/dealers/[id]/contact` - Contact form

### 4.3 Real-time Chat

**Implementation approach:**
- Use Server-Sent Events (SSE) for real-time updates
- Store messages in PostgreSQL
- Implement typing indicators

**Code Pattern - app/api/chat/[conversationId]/stream/route.ts:**
```typescript
import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth/config';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ conversationId: string }> }
) {
  const session = await auth();
  if (!session) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { conversationId } = await params;
  
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Subscribe to new messages
      const unsubscribe = subscribeToMessages(conversationId, (message) => {
        const data = `data: ${JSON.stringify(message)}\n\n`;
        controller.enqueue(encoder.encode(data));
      });

      request.signal.addEventListener('abort', () => {
        unsubscribe();
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
```

### 4.4 Appointments

**Endpoints to implement:**
- [ ] `GET /api/dealers/[id]/availability` - Available slots
- [ ] `POST /api/appointments` - Book appointment
- [ ] `GET /api/user/appointments` - User's appointments
- [ ] `PATCH /api/appointments/[id]` - Update appointment

---

## Phase 5: Admin Panel (Weeks 5.5-6.5)

### 5.1 Admin Dashboard

**Pages to implement:**
- [ ] `/(admin)/admin/page.tsx` - Overview with stats
- [ ] `/(admin)/admin/vehicles/page.tsx` - Vehicle management
- [ ] `/(admin)/admin/dealers/page.tsx` - Dealer management
- [ ] `/(admin)/admin/users/page.tsx` - User management
- [ ] `/(admin)/admin/monitoring/page.tsx` - System monitoring

### 5.2 Admin Layout with RBAC

**Code Pattern - app/(admin)/layout.tsx:**
```typescript
import { requirePermission } from '@/lib/auth/rbac';
import { AdminSidebar } from '@/components/admin/sidebar';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePermission('admin:access');

  return (
    <div className="flex min-h-screen">
      <AdminSidebar />
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
```

### 5.3 Admin APIs

**Endpoints to implement:**
- [ ] `GET /api/admin/stats` - Dashboard statistics
- [ ] `GET /api/admin/vehicles` - Vehicle list with pagination
- [ ] `PATCH /api/admin/vehicles/[id]` - Update vehicle
- [ ] `DELETE /api/admin/vehicles/[id]` - Delete vehicle
- [ ] `GET /api/admin/dealers` - Dealer management
- [ ] `GET /api/admin/users` - User management
- [ ] `PATCH /api/admin/users/[id]/role` - Update user role
- [ ] `GET /api/admin/monitoring/*` - Various monitoring endpoints

### 5.4 SEO Management

**Endpoints to implement:**
- [ ] `GET /api/admin/seo/meta-tags` - Meta tag templates
- [ ] `POST /api/admin/seo/meta-tags` - Create meta tag
- [ ] `GET /api/admin/seo/redirects` - 301/302 redirects
- [ ] `POST /api/admin/seo/redirects` - Create redirect
- [ ] `GET /api/admin/seo/404-errors` - 404 monitoring

### 5.5 Data Normalization

**Endpoints to implement:**
- [ ] `GET /api/admin/normalization/stats` - Normalization statistics
- [ ] `GET /api/admin/normalization/unmatched` - Unmatched values
- [ ] `POST /api/admin/normalization/resolve` - Resolve mapping
- [ ] `POST /api/admin/normalization/run` - Trigger normalization

---

## Phase 6: Integrations (Week 7)

### 6.1 Facebook Ads Manager

**Services to implement:**
- [ ] Facebook Graph API client
- [ ] Campaign management
- [ ] Ad set management
- [ ] Ad creative management
- [ ] Performance scoring
- [ ] AI-powered recommendations

**Code Pattern - lib/services/facebook/client.ts:**
```typescript
const FACEBOOK_API_VERSION = 'v21.0';
const BASE_URL = `https://graph.facebook.com/${FACEBOOK_API_VERSION}`;

export class FacebookClient {
  private accessToken: string;

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  async getAdAccounts() {
    const response = await fetch(
      `${BASE_URL}/me/adaccounts?fields=id,name,account_status&access_token=${this.accessToken}`
    );
    return response.json();
  }

  async getCampaigns(accountId: string) {
    const response = await fetch(
      `${BASE_URL}/${accountId}/campaigns?fields=id,name,status,objective&access_token=${this.accessToken}`
    );
    return response.json();
  }

  // ... more methods
}
```

### 6.2 AI Services

**Services to implement:**
- [ ] Google Gemini integration (search insights, content generation)
- [ ] OpenAI integration (ad recommendations)
- [ ] Image analysis for sorting

**Code Pattern - lib/services/ai/gemini.ts:**
```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function generateSearchInsights(
  vehicles: Vehicle[],
  searchQuery: string
): Promise<string> {
  const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

  const prompt = `Analyze these ${vehicles.length} vehicles matching "${searchQuery}" and provide helpful buying insights...`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}
```

### 6.3 Email Service (Resend)

**Code Pattern - lib/services/email/index.ts:**
```typescript
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendSavedSearchAlert(
  to: string,
  searchName: string,
  newVehicles: Vehicle[]
) {
  await resend.emails.send({
    from: 'SearchShop <alerts@searchshop.com>',
    to,
    subject: `New matches for "${searchName}"`,
    react: SavedSearchAlertEmail({ searchName, vehicles: newVehicles }),
  });
}
```

### 6.4 Image Processing

**Services to implement:**
- [ ] ImageKit CDN integration
- [ ] Image optimization utility
- [ ] Image sorting with AI

---

## Phase 7: Polish & Deploy (Week 8)

### 7.1 Performance Optimization

**Tasks:**
- [ ] Implement proper caching strategies
- [ ] Add loading states and skeletons
- [ ] Optimize images with next/image
- [ ] Implement streaming for large lists
- [ ] Add error boundaries

**Code Pattern - Caching:**
```typescript
import { unstable_cache } from 'next/cache';

export const getPopularVehicles = unstable_cache(
  async (vertical: string) => {
    return db.query.vehicles.findMany({
      where: eq(vehicles.vertical, vertical),
      orderBy: desc(vehicles.viewCount),
      limit: 10,
    });
  },
  ['popular-vehicles'],
  { revalidate: 3600 } // 1 hour
);
```

### 7.2 SEO Implementation

**Tasks:**
- [ ] Dynamic sitemap generation
- [ ] Robots.txt configuration
- [ ] Structured data (JSON-LD)
- [ ] Open Graph tags
- [ ] Twitter cards

**Code Pattern - app/sitemap.ts:**
```typescript
import { MetadataRoute } from 'next';
import { db } from '@/lib/db';
import { vehicles, dealers } from '@/lib/db/schema';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://searchshop.com';

  // Static pages
  const staticPages = [
    { url: baseUrl, lastModified: new Date() },
    { url: `${baseUrl}/rv`, lastModified: new Date() },
    { url: `${baseUrl}/boat`, lastModified: new Date() },
    // ...
  ];

  // Dynamic vehicle pages
  const allVehicles = await db.select({ id: vehicles.id, updatedAt: vehicles.updatedAt })
    .from(vehicles)
    .where(eq(vehicles.isActive, true));

  const vehiclePages = allVehicles.map((v) => ({
    url: `${baseUrl}/vehicle/${v.id}`,
    lastModified: v.updatedAt,
  }));

  return [...staticPages, ...vehiclePages];
}
```

### 7.3 Testing

**Tasks:**
- [ ] Unit tests for utilities
- [ ] Integration tests for API routes
- [ ] E2E tests for critical flows
- [ ] Performance testing
- [ ] Accessibility audit

### 7.4 Deployment

**Tasks:**
- [ ] Configure production environment variables
- [ ] Set up database migrations
- [ ] Configure CDN and caching
- [ ] Set up monitoring (error tracking, analytics)
- [ ] Deploy to Replit

---

## Migration Checklist

### Express Endpoints to Next.js Routes

| Category | Express Endpoints | Next.js Routes | Status |
|----------|-------------------|----------------|--------|
| Auth | 6 | `/api/auth/*` | Pending |
| Vehicles | 25+ | `/api/vehicles/*` | Pending |
| Dealers | 15+ | `/api/dealers/*` | Pending |
| User | 12 | `/api/user/*` | Pending |
| Search | 5 | `/api/search/*` | Pending |
| Admin | 40+ | `/api/admin/*` | Pending |
| Facebook | 30+ | `/api/facebook/*` | Pending |
| Chat | 8 | `/api/chat/*` | Pending |

### Components to Migrate

| Category | Count | Status |
|----------|-------|--------|
| UI Components | 48 | Done |
| Vehicle Components | 15 | Pending |
| Search Components | 10 | Pending |
| Dealer Components | 8 | Pending |
| Admin Components | 25 | Pending |
| Layout Components | 10 | Pending |

### Services to Implement

| Service | Express Location | Next.js Location | Status |
|---------|------------------|------------------|--------|
| Facebook API | server/services/facebook.ts | lib/services/facebook/ | Pending |
| AI Insights | server/services/ai-insights.ts | lib/services/ai/ | Pending |
| Image Proxy | server/image-proxy.ts | lib/services/images/ | Pending |
| Email | server/email-service.ts | lib/services/email/ | Pending |
| Normalization | server/normalization/ | lib/services/normalization/ | Pending |

---

## Key Architectural Decisions

### 1. Server Components by Default
All components are Server Components unless they need interactivity. This improves performance and reduces client-side JavaScript.

### 2. Server Actions for Mutations
Use Server Actions instead of REST POST/PATCH/DELETE for form submissions. This provides type safety and automatic revalidation.

### 3. Parallel Data Fetching
Use `Promise.all()` to fetch independent data in parallel, reducing waterfall requests.

### 4. Streaming for Large Lists
Use Suspense boundaries and streaming to progressively render large data sets.

### 5. Edge Middleware for Auth
Use Next.js middleware for authentication checks to protect routes at the edge.

### 6. Centralized Error Handling
Use error.tsx boundaries at route segment levels for graceful error handling.

---

## Environment Variables

```env
# Database
DATABASE_URL=postgresql://...

# Auth
NEXTAUTH_URL=https://searchshop.com
NEXTAUTH_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
APPLE_CLIENT_ID=...
APPLE_CLIENT_SECRET=...

# AI
GEMINI_API_KEY=...
OPENAI_API_KEY=...

# Email
RESEND_API_KEY=...

# Images
IMAGEKIT_PUBLIC_KEY=...
IMAGEKIT_PRIVATE_KEY=...
IMAGEKIT_URL_ENDPOINT=...

# Facebook
FACEBOOK_APP_ID=...
FACEBOOK_APP_SECRET=...
FACEBOOK_ACCESS_TOKEN=...

# External APIs
SERPAPI_API_KEY=...
SCRAPER_API_KEY=...
```

---

## Risk Mitigation

1. **Gradual Rollout**: Deploy Next.js alongside Express initially, migrate traffic gradually
2. **Feature Flags**: Use feature flags to toggle between old and new implementations
3. **Database Compatibility**: Same Drizzle schema works in both environments
4. **Rollback Plan**: Keep Express codebase ready for quick rollback if needed
5. **Monitoring**: Set up comprehensive logging and alerting before migration

---

## Success Criteria

- [ ] All 200+ Express endpoints migrated to Next.js
- [ ] All pages render correctly with SEO metadata
- [ ] Authentication works with all providers
- [ ] Real-time chat functions properly
- [ ] Admin panel fully functional with RBAC
- [ ] Performance equal or better than Express version
- [ ] Zero downtime during migration
- [ ] All automated tests passing
