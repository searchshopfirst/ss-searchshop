import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, dealers, articles, manufacturers } from "@/lib/db/schema";
import { count, eq, isNotNull, sql, and, or, like, ilike } from "drizzle-orm";

const VERTICALS = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];

const STATIC_PAGES = [
  { path: '/', name: 'Home', category: 'static' },
  { path: '/about', name: 'About', category: 'static' },
  { path: '/contact', name: 'Contact', category: 'static' },
  { path: '/privacy', name: 'Privacy Policy', category: 'static' },
  { path: '/terms', name: 'Terms of Service', category: 'static' },
  { path: '/how-it-works', name: 'How It Works', category: 'static' },
  { path: '/for-dealers', name: 'For Dealers', category: 'static' },
  { path: '/sell', name: 'Sell Your Vehicle', category: 'static' },
  { path: '/vehiscore', name: 'Vehiscore', category: 'static' },
  { path: '/finance', name: 'Finance', category: 'static' },
  { path: '/dealers', name: 'Dealer Directory', category: 'static' },
  { path: '/discover', name: 'Discover', category: 'static' },
  { path: '/resources', name: 'Resources', category: 'static' },
  { path: '/saved', name: 'Saved Vehicles', category: 'static' },
  { path: '/compare', name: 'Compare Vehicles', category: 'static' },
  { path: '/recent-searches', name: 'Recent Searches', category: 'static' },
  { path: '/saved-searches', name: 'Saved Searches', category: 'static' },
  { path: '/articles', name: 'Articles', category: 'static' },
  { path: '/manufacturers', name: 'Manufacturers', category: 'static' },
  { path: '/collections', name: 'Collections', category: 'static' },
  { path: '/ai-search', name: 'AI Search', category: 'static' },
  { path: '/create-listing', name: 'Create Listing', category: 'static' },
];

const VERTICAL_PAGE_TYPES = [
  { suffix: '/search', name: 'Search', category: 'vertical' },
  { suffix: '/explore', name: 'Explore', category: 'vertical' },
  { suffix: '/reviews', name: 'Reviews', category: 'vertical' },
  { suffix: '/pricing-tools', name: 'Pricing Tools', category: 'vertical' },
  { suffix: '/buyers-guide', name: 'Buyers Guide', category: 'vertical' },
];

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get('category') || 'all';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search') || '';
    const vertical = searchParams.get('vertical') || '';

    const allPages: Array<{
      path: string;
      name: string;
      category: string;
      vertical?: string;
      entityId?: number | string;
      entityType?: string;
    }> = [];

    // Add static pages
    if (category === 'all' || category === 'static') {
      STATIC_PAGES.forEach(p => {
        if (!search || p.path.toLowerCase().includes(search.toLowerCase()) || p.name.toLowerCase().includes(search.toLowerCase())) {
          allPages.push(p);
        }
      });
    }

    // Add vertical pages
    if (category === 'all' || category === 'vertical') {
      VERTICALS.forEach(v => {
        if (!vertical || vertical === v) {
          VERTICAL_PAGE_TYPES.forEach(pt => {
            const path = `/${v}${pt.suffix}`;
            if (!search || path.toLowerCase().includes(search.toLowerCase()) || pt.name.toLowerCase().includes(search.toLowerCase())) {
              allPages.push({
                path,
                name: `${v.toUpperCase()} ${pt.name}`,
                category: 'vertical',
                vertical: v,
              });
            }
          });
        }
      });
    }

    // Get dynamic content counts
    const [vehicleCount] = await db.select({ count: count() }).from(vehicles).where(eq(vehicles.isActive, true));
    const [dealerCount] = await db.select({ count: count() }).from(dealers).where(eq(dealers.status, 'active'));
    const [articleCount] = await db.select({ count: count() }).from(articles).where(eq(articles.status, 'published'));
    const [manufacturerCount] = await db.select({ count: count() }).from(manufacturers).where(eq(manufacturers.active, true));

    // Add dynamic pages based on category filter
    if (category === 'all' || category === 'vehicle') {
      const vehicleConditions = [eq(vehicles.isActive, true)];
      if (vertical) {
        vehicleConditions.push(eq(vehicles.vertical, vertical));
      }
      if (search) {
        vehicleConditions.push(
          or(
            ilike(vehicles.title, `%${search}%`),
            ilike(vehicles.make, `%${search}%`),
            ilike(vehicles.model, `%${search}%`)
          )!
        );
      }
      
      const vehicleResults = await db.select({
        id: vehicles.id,
        title: vehicles.title,
        vertical: vehicles.vertical,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
      })
      .from(vehicles)
      .where(and(...vehicleConditions))
      .limit(category === 'vehicle' ? limit : 100)
      .offset(category === 'vehicle' ? (page - 1) * limit : 0);

      vehicleResults.forEach(v => {
        const displayName = v.title || `${v.year || ''} ${v.make || ''} ${v.model || ''}`.trim() || `Vehicle ${v.id}`;
        allPages.push({
          path: `/vehicle/${v.id}`,
          name: displayName,
          category: 'vehicle',
          vertical: v.vertical || undefined,
          entityId: v.id,
          entityType: 'vehicle',
        });
      });
    }

    if (category === 'all' || category === 'dealer') {
      const dealerConditions = [eq(dealers.status, 'active')];
      if (search) {
        dealerConditions.push(ilike(dealers.name, `%${search}%`));
      }
      
      const dealerResults = await db.select({
        id: dealers.id,
        name: dealers.name,
      })
      .from(dealers)
      .where(and(...dealerConditions))
      .limit(category === 'dealer' ? limit : 100)
      .offset(category === 'dealer' ? (page - 1) * limit : 0);

      dealerResults.forEach(d => {
        allPages.push({
          path: `/dealers/${d.id}`,
          name: d.name || `Dealer ${d.id}`,
          category: 'dealer',
          entityId: d.id,
          entityType: 'dealer',
        });
      });
    }

    if (category === 'all' || category === 'article') {
      const articleConditions = [eq(articles.status, 'published')];
      if (vertical) {
        articleConditions.push(eq(articles.vertical, vertical));
      }
      if (search) {
        articleConditions.push(ilike(articles.title, `%${search}%`));
      }
      
      const articleResults = await db.select({
        id: articles.id,
        title: articles.title,
        slug: articles.slug,
        vertical: articles.vertical,
      })
      .from(articles)
      .where(and(...articleConditions))
      .limit(category === 'article' ? limit : 100)
      .offset(category === 'article' ? (page - 1) * limit : 0);

      articleResults.forEach(a => {
        allPages.push({
          path: `/${a.vertical || 'rv'}/article/${a.slug || a.id}`,
          name: a.title || `Article ${a.id}`,
          category: 'article',
          vertical: a.vertical || undefined,
          entityId: a.id,
          entityType: 'article',
        });
      });
    }

    if (category === 'all' || category === 'manufacturer') {
      const manufacturerConditions = [eq(manufacturers.active, true)];
      if (search) {
        manufacturerConditions.push(ilike(manufacturers.name, `%${search}%`));
      }
      
      const manufacturerResults = await db.select({
        id: manufacturers.id,
        name: manufacturers.name,
        slug: manufacturers.slug,
      })
      .from(manufacturers)
      .where(and(...manufacturerConditions))
      .limit(category === 'manufacturer' ? limit : 100)
      .offset(category === 'manufacturer' ? (page - 1) * limit : 0);

      manufacturerResults.forEach(m => {
        allPages.push({
          path: `/manufacturer/${m.slug || m.id}`,
          name: m.name || `Manufacturer ${m.id}`,
          category: 'manufacturer',
          entityId: m.id,
          entityType: 'manufacturer',
        });
      });
    }

    // Calculate totals
    const staticCount = STATIC_PAGES.length;
    const verticalPagesCount = VERTICALS.length * VERTICAL_PAGE_TYPES.length;
    const totalDynamicPages = vehicleCount.count + dealerCount.count + articleCount.count + manufacturerCount.count;
    const totalPages = staticCount + verticalPagesCount + totalDynamicPages;

    // Paginate all pages if category is 'all'
    const offset = (page - 1) * limit;
    const paginatedPages = category === 'all' 
      ? allPages.slice(offset, offset + limit) 
      : allPages;

    return NextResponse.json({
      pages: paginatedPages,
      pagination: {
        page,
        limit,
        total: category === 'all' ? allPages.length : (
          category === 'static' ? staticCount :
          category === 'vertical' ? verticalPagesCount :
          category === 'vehicle' ? vehicleCount.count :
          category === 'dealer' ? dealerCount.count :
          category === 'article' ? articleCount.count :
          category === 'manufacturer' ? manufacturerCount.count : 0
        ),
        totalPages: Math.ceil((category === 'all' ? allPages.length : totalPages) / limit),
      },
      summary: {
        total: totalPages,
        static: staticCount,
        vertical: verticalPagesCount,
        vehicles: vehicleCount.count,
        dealers: dealerCount.count,
        articles: articleCount.count,
        manufacturers: manufacturerCount.count,
      },
      categories: [
        { id: 'all', name: 'All Pages', count: totalPages },
        { id: 'static', name: 'Static Pages', count: staticCount },
        { id: 'vertical', name: 'Vertical Pages', count: verticalPagesCount },
        { id: 'vehicle', name: 'Vehicle Detail Pages', count: vehicleCount.count },
        { id: 'dealer', name: 'Dealer Pages', count: dealerCount.count },
        { id: 'article', name: 'Article Pages', count: articleCount.count },
        { id: 'manufacturer', name: 'Manufacturer Pages', count: manufacturerCount.count },
      ],
    });
  } catch (error) {
    console.error('Site audit error:', error);
    return NextResponse.json(
      { error: 'Failed to generate site audit' },
      { status: 500 }
    );
  }
}
