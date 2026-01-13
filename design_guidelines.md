# Design Guidelines: RV Vehicle Search Platform

## Design Approach

**Hybrid Approach**: Drawing from leading automotive marketplaces (Autotrader, Carvana, RVTrader) combined with Material Design principles for data-heavy interfaces.

**Core Principles**:
- Efficiency-first: Users should find their ideal RV in minimal clicks
- Information clarity: Present complex vehicle data in scannable formats
- Trust-building: Professional, credible presentation befitting high-value purchases
- Filter-forward: Search/filter tools are primary navigation elements

---

## Typography

**Font Stack**:
- Primary: Inter (via Google Fonts) - exceptional readability for data-dense content
- Fallback: system-ui, -apple-system, sans-serif

**Hierarchy**:
- Hero/Page Headers: 3.5rem (56px), font-weight 700, tracking tight
- Section Headers: 2rem (32px), font-weight 600
- Vehicle Card Titles: 1.25rem (20px), font-weight 600
- Body/Descriptions: 1rem (16px), font-weight 400, line-height 1.6
- Metadata/Labels: 0.875rem (14px), font-weight 500, uppercase with tracking-wide
- Pricing: 1.5rem (24px), font-weight 700
- Filter Labels: 0.875rem (14px), font-weight 600

---

## Layout System

**Spacing Primitives**: Use Tailwind units of 2, 4, 8, 12, 16 (e.g., p-4, gap-8, mt-12)
- Micro spacing: 2-4 units (within components)
- Standard spacing: 8-12 units (between sections)
- Major spacing: 16-24 units (page sections)

**Grid System**:
- Container: max-w-7xl (1280px) with px-4 md:px-8
- Search Results Grid: 
  - Mobile: 1 column
  - Tablet: 2 columns (md:grid-cols-2)
  - Desktop: 3 columns (lg:grid-cols-3)
- Filter Sidebar: Fixed 280px width on desktop, collapsible drawer on mobile

---

## Component Library

### Navigation
- Sticky header with logo, category navigation, and user account
- Breadcrumb navigation below header showing search path
- Mobile: Hamburger menu with slide-out navigation

### Search Interface
**Hero Search Bar** (above results):
- Large, prominent search input with location autocomplete
- Quick filter chips (Vehicle Type, Price Range, Year)
- "Advanced Filters" toggle button
- Appears on homepage and persists at top of search results

**Filter Sidebar**:
- Accordion-style filter groups (Vehicle Type, Make/Model, Price, Year, Mileage, Location, Features)
- Each filter shows count of matching results
- "Apply Filters" and "Clear All" buttons at bottom
- Sticky positioning on desktop

### Vehicle Listing Cards
**Card Structure**:
- Image carousel with 4-6 photos, navigation dots, expand-to-fullscreen icon
- "Featured" or "New Arrival" badge (top-left corner)
- Favorite/Save heart icon (top-right corner)
- Vehicle title (Year, Make, Model, Trim)
- Price (large, bold) with "Est. Payment" below
- Key specs grid: Mileage, Length, Sleeps, Engine
- Location with distance from search point
- Dealer/Seller name
- "View Details" button (full-width, primary action)

**Card Interaction**:
- Entire card clickable to details page
- Hover state: subtle elevation shadow, image zoom
- Image carousel: swipeable on mobile, arrow navigation on desktop

### Results Header
- "X Vehicles Found" count
- Sort dropdown: Relevance, Price: Low-High, Price: High-Low, Year: Newest, Mileage: Low-High
- View toggle: Grid/List view icons
- "Save Search" button

### Data Display
**Specification Tables**:
- Two-column layout (label: value)
- Alternating row backgrounds for scannability
- Icons for visual categories (engine, dimensions, features)

**Price Displays**:
- Large primary price
- Financing calculator widget
- "Get Lowest Price" CTA button
- Trade-in value estimator link

### Forms
**Contact Dealer Forms**:
- Name, Email, Phone, Message fields
- "I'm interested in this vehicle" pre-filled message
- Vehicle details summary card adjacent to form
- Privacy policy checkbox
- Primary "Send Message" button

**Filter Inputs**:
- Range sliders for price/year/mileage with value displays
- Multi-select checkboxes for categorical filters
- Autocomplete dropdowns for make/model/location

### Trust Elements
**Dealer Cards**:
- Dealer logo, name, rating stars
- Address, phone, hours
- "X vehicles in stock"
- "Visit dealer page" link

**Vehicle History Badge**:
- "Clean Title" or "1-Owner" badges
- "Free CARFAX Report" button

---

## Images

### Hero Section Image
**Large hero banner** spanning full viewport width (not height):
- Lifestyle image: Family enjoying RV road trip, scenic national park backdrop
- Image treatment: Subtle dark overlay (opacity 0.3) for text legibility
- Overlaid elements centered: Large heading "Find Your Perfect RV", search bar component with blurred background
- Height: 60vh on desktop, 50vh on mobile

### Vehicle Images
- High-quality photos (minimum 800x600px)
- 4-6 images per vehicle: exterior angles, interior living space, cockpit, storage
- Placeholder for missing images: Gray background with RV icon outline

### Category Icons
- Simple line icons for vehicle types (Class A, Class B, Class C, Travel Trailer, Fifth Wheel)
- Feature icons in spec lists (bed, shower, kitchen, slideout)

### Trust Badges
- Partner dealer logos
- "Verified Listing" checkmark icons
- Financing provider logos

---

## Home Page Sections

### Hero Section
- Full-width background image with dark overlay
- Centered heading "Find Your Dream RV"
- Two-input search form: keyword search + location
- Primary CTA button "Search RVs"
- Gradient background from primary/10 to background

### Trust Indicators
- 4-column grid (2 cols mobile, 4 desktop)
- Icons with large numbers and labels
- Center-aligned content
- Primary colored icons

### Browse by Category
- 6 RV type cards in responsive grid (1/2/3 columns)
- Each card: Image background with gradient overlay, title, listing count, description, "View All" button
- Hover effect: Image zoom, card elevation

### Featured Listings
- 3-card grid with "Featured" badges
- Each card: Image, title, price (large, primary color), location
- Badge positioned top-right
- Click-to-detail navigation

### Recent Price Drops
- 3-card grid showing savings opportunity
- Old price (strikethrough), new price (destructive/red color)
- Savings badge with TrendingDown icon
- Dealer name and location displayed

### Featured Dealers
- 4-card grid displaying top dealers
- Circular logo (20x20 with overflow:hidden)
- Star rating with filled icon + review count
- Location with map pin icon
- Inventory count
- Center-aligned content

### Featured Manufacturers
- 6-card grid (2/3/6 columns responsive)
- Square logo (16x16)
- Brand name, star rating, model count
- Compact card design for efficient space use

### Banner Ad Zone
- Full-width promotional section
- Card with centered content
- Award icon, heading, description
- Two CTA buttons (primary + outline)
- Gradient background wrapper

### Review Sections
- Two-column grid (stacked on mobile)
- Dealer Review Card: Building2 icon, title, description, CTA button
- RV Review Card: Caravan icon, title, description, CTA button
- Center-aligned content with icons

### Sell Your RV Section
- Split layout: Image left (with gradient overlay), content right
- Benefits list with icons (Shield, ThumbsUp, TrendingUp)
- Two action buttons
- DollarSign icon
- Responsive: stacks on mobile

### How It Works
- 3-step process display
- Numbered circles (primary background)
- Step titles and descriptions
- Center-aligned

### Popular Searches
- Horizontal chip layout with flex-wrap
- Outline button style
- Click-to-search navigation

### Final CTA
- Primary background, primary-foreground text
- Large heading and description
- Two buttons: secondary + outline (with custom styling for contrast)

## Page Structure

### Home Page
1. **Header**: Sticky navigation
2. **Hero**: Search interface (py-20 md:py-32)
3. **Trust Indicators**: 4-stat grid (py-12)
4. **Browse by Category**: 6-card grid (py-16)
5. **Featured Listings**: 3-card grid with muted background (py-16)
6. **Recent Price Drops**: 3-card grid (py-16)
7. **Featured Dealers**: 4-card grid with muted background (py-16)
8. **Featured Manufacturers**: 6-card grid (py-16)
9. **Banner Ad Zone**: Promotional card (py-8)
10. **Review Sections**: 2-card grid with muted background (py-16)
11. **Sell Your RV**: Split card layout (py-16)
12. **How It Works**: 3-step display (py-16)
13. **Popular Searches**: Chip list with muted background (py-16)
14. **Final CTA**: Primary background (py-20)
15. **Footer**: Standard footer

### Search Results Page
1. **Hero Search Bar**: Persistent search with filters (12-16 units padding)
2. **Breadcrumbs**: "Home > RV Search > [Filters Applied]"
3. **Results Layout**: 
   - Left sidebar (280px): Filter panels
   - Main content area: Results header + vehicle grid
   - Right rail (optional): Featured listings, dealer spotlight
4. **Pagination**: Bottom of results, 1 2 3...10 with prev/next arrows
5. **Footer**: Standard site footer

### Filter Panel Sections (Sidebar)
- Vehicle Type (Class A, B, C, Travel Trailer, etc.)
- Make & Model (nested dropdowns)
- Price Range (dual slider)
- Year Range (dual slider)
- Mileage Range (dual slider)
- Location (radius search)
- Length/Size
- Sleeping Capacity
- Features (slideouts, awning, generator, solar, etc.)
- Condition (new, used, certified pre-owned)

---

## Accessibility & Interactions

- All filters keyboard navigable
- Focus states: 2px outline on interactive elements
- ARIA labels for icon-only buttons
- Screen reader announcements for filter count updates
- High contrast ratios (4.5:1 minimum)
- Touch targets minimum 44x44px on mobile

**Minimal Animations**:
- Filter panel expand/collapse: 200ms ease
- Card hover elevation: 150ms ease
- Image carousel transitions: 300ms ease
- Loading skeletons for async content

---

## Mobile Considerations

- Filter sidebar becomes bottom sheet drawer
- Search bar remains sticky at top
- Vehicle cards stack single column
- Swipeable image carousels
- Collapsible spec sections in detail view
- Floating "Apply Filters" button when drawer open
- Tap-to-call dealer phone numbers

---

## Admin Dashboard Design

### Layout
- Header with logo, "Admin Dashboard" title, user info, logout button
- Tabbed navigation (6 tabs)
- Content area with cards and tables
- Consistent spacing (py-8 for page, p-8 for cards)

### Dashboard Tabs
**Overview Tab**:
- 4-stat cards with icons (Vehicles, Dealers, Active Feeds, Leads)
- Quick stats card with additional metrics
- Grid layout (2/4 columns responsive)

**Data Table Tabs** (Vehicles, Dealers, Feeds, Leads, Users):
- Card wrapper with title and description
- Table with headers and sortable columns
- Status badges (color-coded by state)
- Action buttons (Edit, View, Run)
- Empty states with icons and CTAs

### Feed Management Interface
- Feed list table with columns: Name, Dealer, Type, Status, Schedule, Last Run, Actions
- Status badges: active (default), paused (secondary), error (destructive)
- Empty state: Database icon, message, "Create Feed" button
- Action buttons: View (outline), Run (outline, disabled if not active)

### Dealer Edit Interface
- 4-tab layout: Information, Contact, Location, Reviews
- Form sections with labels and inputs
- Multi-select for shop types
- JSON editor for operating hours
- Multiple contact channel inputs (6 types)
- Lead routing configuration (6 assignment types)
- Save button at bottom of each tab

### Design Patterns
- **Cards**: Use shadcn Card component with proper spacing
- **Tables**: Header with actions, sortable columns, row hover states
- **Forms**: Labels, inputs with validation, help text
- **Badges**: Color-coded status indicators
- **Buttons**: Consistent sizing (sm for table actions, lg for primary CTAs)
- **Empty States**: Icon, heading, description, CTA button
- **Tabs**: Consistent across all admin pages

### Color Usage
- **Primary**: Main actions, active states
- **Secondary**: Alternative actions
- **Destructive**: Errors, deletions, price drops (savings)
- **Muted**: Backgrounds, secondary text
- **Default**: Standard badges and indicators

### Spacing & Padding
- Page wrapper: `py-8 px-4 md:px-8`
- Card content: `p-6` or `p-8`
- Section spacing: `py-16` on home page
- Between elements: `gap-4`, `gap-6`, `gap-8`
- Card grids: `gap-4` or `gap-6`

### Interactive Elements
- **Hover States**: Use `hover-elevate` class for subtle elevation
- **Active States**: Use `active-elevate-2` for press feedback
- **Clickable Cards**: Full card clickable with cursor-pointer
- **Buttons**: Standard shadcn variants with proper contrast

---

**Design Mandate**: Create a professional, trustworthy marketplace experience that prioritizes search efficiency and information clarity. Every element should facilitate the user's journey from search to vehicle discovery to dealer contact. The design should feel modern and credible for a high-consideration purchase category.

For admin interfaces, prioritize data density while maintaining scannability. Use consistent patterns for tables, forms, and status indicators. Ensure all actions are clearly labeled and accessible.