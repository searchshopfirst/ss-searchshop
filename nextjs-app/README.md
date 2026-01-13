# SearchShop - Next.js Migration

This is the Next.js 14+ version of SearchShop, migrated from React + Vite + Express.

## Migration Status

**Phase 1: Foundation Setup** - COMPLETE
- [x] Next.js project structure with App Router
- [x] TypeScript configuration
- [x] Tailwind CSS setup
- [x] Shared schema copied from original
- [x] Database connection (Drizzle + Neon)
- [x] Basic UI components (Button, Card, Input, Select)
- [x] Home page with vertical navigation
- [x] Vertical pages (dynamic routes)
- [x] 404 page

**Phase 2: API Routes Migration** - COMPLETE
- [x] Vehicles search API (`/api/vehicles`)
- [x] Single vehicle API (`/api/vehicles/[id]`)
- [x] Dealers API (`/api/dealers`)
- [x] Single dealer API (`/api/dealers/[id]`)
- [x] Search filters API (`/api/search/filters`)
- [x] NextAuth.js authentication
- [x] User registration API
- [x] Login/Signup pages
- [x] Auth middleware for protected routes

**Phase 3: Core Pages Migration** - COMPLETE
- [x] Search results page with filters sidebar
- [x] Vehicle detail page with image gallery
- [x] Dealer directory page
- [x] Dealer profile page
- [x] Shared header component with navigation
- [x] Shared footer component
- [x] Vehicle card component
- [x] Search filters component
- [x] Pagination

**Phase 4: Advanced Features** - COMPLETE
- [x] Saved vehicles API (`/api/user/saved-vehicles`)
- [x] Saved searches API (`/api/user/saved-searches`)
- [x] User dashboard (`/dashboard`)
- [x] Contact/inquiry form component
- [x] Similar vehicles component
- [x] Session provider for NextAuth.js

## Getting Started

```bash
# Install dependencies
cd nextjs-app
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your values

# Run development server
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) to see the app.

## Project Structure

```
nextjs-app/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── [vertical]/         # Dynamic vertical routes
│   │   │   ├── page.tsx        # Vertical home page
│   │   │   ├── search/         # Search results page
│   │   │   └── vehicle/[id]/   # Vehicle detail page
│   │   ├── (auth)/             # Auth route group
│   │   │   ├── login/          # Login page
│   │   │   └── signup/         # Signup page
│   │   ├── dealers/            # Dealer pages
│   │   │   ├── page.tsx        # Dealer directory
│   │   │   └── [id]/           # Dealer profile
│   │   ├── api/                # API routes
│   │   │   ├── vehicles/       # Vehicles API
│   │   │   ├── dealers/        # Dealers API
│   │   │   ├── search/         # Search filters API
│   │   │   └── auth/           # NextAuth.js
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Home page
│   │   ├── not-found.tsx       # 404 page
│   │   └── globals.css         # Global styles
│   ├── components/
│   │   ├── layout/             # Layout components
│   │   │   ├── header.tsx      # Site header
│   │   │   └── footer.tsx      # Site footer
│   │   ├── vehicles/           # Vehicle components
│   │   │   └── vehicle-card.tsx
│   │   ├── search/             # Search components
│   │   │   └── search-filters.tsx
│   │   └── ui/                 # shadcn/ui components
│   ├── lib/                    # Utilities
│   │   ├── db.ts               # Database connection
│   │   ├── filters.ts          # Search filter utilities
│   │   └── utils.ts            # Helper functions
│   ├── hooks/                  # Custom React hooks
│   ├── types/                  # TypeScript type definitions
│   └── shared/                 # Shared types (from original)
│       └── schema.ts           # Drizzle schema
├── public/                     # Static assets
├── middleware.ts               # Auth middleware
├── next.config.mjs             # Next.js config
├── tailwind.config.ts          # Tailwind config
└── tsconfig.json               # TypeScript config
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/vehicles` | GET | Search vehicles with filters |
| `/api/vehicles/[id]` | GET | Get single vehicle details |
| `/api/dealers` | GET | List dealers with filters |
| `/api/dealers/[id]` | GET | Get single dealer details |
| `/api/search/filters` | GET | Get filter options for a vertical |
| `/api/auth/[...nextauth]` | GET/POST | NextAuth.js endpoints |
| `/api/auth/register` | POST | User registration |

## Pages

| Route | Description |
|-------|-------------|
| `/` | Home page with vertical navigation |
| `/[vertical]` | Vertical landing page (rv, boat, cycle, atv, auto, snowmobile) |
| `/[vertical]/search` | Search results with filters |
| `/[vertical]/vehicle/[id]` | Vehicle detail page |
| `/dealers` | Dealer directory |
| `/dealers/[id]` | Dealer profile page |
| `/login` | User login |
| `/signup` | User registration |

## Next Steps

1. Port saved searches and user features
2. Add contact forms for vehicles/dealers
3. Implement similar vehicles section
4. Add market comparison features
5. Port admin dashboard
6. Performance optimization with Server Components
7. Testing and deployment
