import { Metadata } from "next";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { eq, desc, and } from "drizzle-orm";
import Link from "next/link";
import { FileText, BookOpen, ChevronRight, ArrowLeft } from "lucide-react";
import { getProxiedImageUrl } from "@/lib/imagekit";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";

interface Props {
  searchParams: Promise<{ vertical?: string }>;
}

const verticalDisplayNames: Record<string, string> = {
  rv: "RVs & Motorhomes",
  boat: "Boats & Watercraft",
  auto: "Autos & Cars",
  atv: "ATVs & UTVs",
  snowmobile: "Snowmobiles",
  cycle: "Motorcycles",
};

const verticalOrder = ["rv", "boat", "auto", "atv", "snowmobile", "cycle"];

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const vertical = params.vertical;
  
  if (vertical && verticalDisplayNames[vertical]) {
    return {
      title: `${verticalDisplayNames[vertical]} Articles & Guides | Vehicle Marketplace`,
      description: `Browse our collection of articles and guides for ${verticalDisplayNames[vertical]}. Expert advice for buying, selling, and owning ${verticalDisplayNames[vertical].toLowerCase()}.`,
      openGraph: {
        title: `${verticalDisplayNames[vertical]} Articles & Guides`,
        description: `Expert articles and guides for ${verticalDisplayNames[vertical].toLowerCase()}.`,
        type: "website",
      },
    };
  }
  
  return {
    title: "Articles & Guides | RVs, Boats, ATVs, Autos & Snowmobiles",
    description: "Browse our comprehensive collection of articles, guides, and tips for buying, selling, and owning RVs, boats, ATVs, autos, and snowmobiles. Expert advice for every vehicle type.",
    openGraph: {
      title: "Articles & Guides | Vehicle Marketplace",
      description: "Expert articles and guides for RVs, boats, ATVs, autos, and snowmobiles.",
      type: "website",
    },
  };
}

interface ArticlesByCategory {
  [category: string]: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    vertical: string | null;
  }[];
}

interface ArticlesByVertical {
  [vertical: string]: ArticlesByCategory;
}

export default async function ArticlesPage({ searchParams }: Props) {
  const params = await searchParams;
  const filterVertical = params.vertical;
  const isFiltered = filterVertical && verticalDisplayNames[filterVertical];

  const whereClause = isFiltered 
    ? and(eq(articles.status, "published"), eq(articles.vertical, filterVertical))
    : eq(articles.status, "published");

  const allArticles = await db
    .select({
      id: articles.id,
      title: articles.title,
      slug: articles.slug,
      description: articles.description,
      category: articles.category,
      vertical: articles.vertical,
      imageUrl: articles.imageUrl,
    })
    .from(articles)
    .where(whereClause)
    .orderBy(desc(articles.createdAt));

  if (isFiltered) {
    const articlesByCategory: ArticlesByCategory = {};

    for (const article of allArticles) {
      const category = article.category || "General";

      if (!articlesByCategory[category]) {
        articlesByCategory[category] = [];
      }
      articlesByCategory[category].push({
        id: article.id,
        title: article.title,
        slug: article.slug,
        description: article.description,
        imageUrl: article.imageUrl,
        vertical: article.vertical,
      });
    }

    const sortedCategories = Object.keys(articlesByCategory).sort();
    const totalArticles = allArticles.length;

    return (
      <div className="min-h-screen bg-background">
        <HeroAdSection>
          <AdZone zoneKey="articles-top-banner" className="w-full max-w-6xl" />
        </HeroAdSection>

        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <header className="mb-8">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4" aria-label="Breadcrumb">
              <Link href="/" className="hover:text-foreground">Home</Link>
              <ChevronRight className="w-4 h-4" />
              <Link href={`/${filterVertical}`} className="hover:text-foreground">{verticalDisplayNames[filterVertical]}</Link>
              <ChevronRight className="w-4 h-4" />
              <span className="text-foreground font-medium">Articles</span>
            </nav>
            
            <div className="flex items-center gap-3 mb-4">
              <BookOpen className="w-8 h-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold">{verticalDisplayNames[filterVertical]} Articles</h1>
            </div>
            <p className="text-lg text-muted-foreground max-w-3xl mb-4">
              Expert advice, buying guides, and tips for {verticalDisplayNames[filterVertical].toLowerCase()}. 
              Browse {totalArticles} articles organized by topic.
            </p>
            <Link 
              href="/articles" 
              className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              View all articles across all vehicle types
            </Link>
          </header>

          <main className="space-y-8">
            {sortedCategories.map(category => {
              const categoryArticles = articlesByCategory[category];
              
              return (
                <section key={category} className="border rounded-lg p-6">
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-muted-foreground" />
                    {category}
                    <span className="text-sm text-muted-foreground font-normal">
                      ({categoryArticles.length} articles)
                    </span>
                  </h2>
                  <div className="grid gap-4">
                    {categoryArticles.map(article => (
                      <Link
                        key={article.id}
                        href={`/${filterVertical}/article/${article.slug}`}
                        className="flex gap-4 p-3 rounded-lg hover:bg-accent/50 transition-colors group"
                        data-testid={`link-article-${article.id}`}
                      >
                        {article.imageUrl && (
                          <div className="flex-shrink-0 w-24 h-16 rounded overflow-hidden bg-muted">
                            <img
                              src={getProxiedImageUrl(article.imageUrl, { width: 120, height: 80, quality: 80 })}
                              alt=""
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium group-hover:text-primary transition-colors line-clamp-1">
                            {article.title}
                          </h3>
                          {article.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                              {article.description}
                            </p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              );
            })}
          </main>

          <footer className="mt-12 pt-8 border-t text-center text-sm text-muted-foreground">
            <p>
              Looking for a specific vehicle? <Link href={`/${filterVertical}/search`} className="text-primary hover:underline">Search our {verticalDisplayNames[filterVertical].toLowerCase()} inventory</Link>.
            </p>
          </footer>
        </div>
      </div>
    );
  }

  const articlesByVertical: ArticlesByVertical = {};

  for (const article of allArticles) {
    const vertical = article.vertical || "other";
    const category = article.category || "General";

    if (!articlesByVertical[vertical]) {
      articlesByVertical[vertical] = {};
    }
    if (!articlesByVertical[vertical][category]) {
      articlesByVertical[vertical][category] = [];
    }
    articlesByVertical[vertical][category].push({
      id: article.id,
      title: article.title,
      slug: article.slug,
      description: article.description,
      imageUrl: article.imageUrl,
      vertical: article.vertical,
    });
  }

  const sortedVerticals = verticalOrder.filter(v => articlesByVertical[v]);
  const totalArticles = allArticles.length;

  return (
    <div className="min-h-screen bg-background">
      <HeroAdSection>
        <AdZone zoneKey="articles-top-banner" className="w-full max-w-6xl" />
      </HeroAdSection>

      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <header className="mb-8">
          <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-foreground">Home</Link>
            <ChevronRight className="w-4 h-4" />
            <span className="text-foreground font-medium">Articles</span>
          </nav>
          
          <div className="flex items-center gap-3 mb-4">
            <BookOpen className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold">Articles & Guides</h1>
          </div>
          <p className="text-lg text-muted-foreground max-w-3xl">
            Expert advice, buying guides, and tips for RVs, boats, ATVs, autos, and snowmobiles. 
            Browse {totalArticles} articles organized by vehicle type and topic.
          </p>
        </header>

        <nav className="mb-8 p-4 bg-muted/50 rounded-lg" aria-label="Quick navigation">
          <h2 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Jump to Section</h2>
          <ul className="flex flex-wrap gap-2">
            {sortedVerticals.map(vertical => (
              <li key={vertical}>
                <a 
                  href={`#${vertical}`}
                  className="inline-block px-3 py-1.5 text-sm font-medium bg-background border rounded-md hover:bg-accent transition-colors"
                >
                  {verticalDisplayNames[vertical] || vertical}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <main>
          {sortedVerticals.map(vertical => {
            const categories = articlesByVertical[vertical];
            const sortedCategories = Object.keys(categories).sort();
            const verticalArticleCount = Object.values(categories).flat().length;

            return (
              <section 
                key={vertical} 
                id={vertical}
                className="mb-12 scroll-mt-20"
                aria-labelledby={`heading-${vertical}`}
              >
                <div className="flex items-center gap-3 mb-6 pb-3 border-b">
                  <h2 
                    id={`heading-${vertical}`}
                    className="text-2xl font-bold"
                  >
                    {verticalDisplayNames[vertical] || vertical}
                  </h2>
                  <span className="text-sm text-muted-foreground bg-muted px-2 py-1 rounded">
                    {verticalArticleCount} articles
                  </span>
                  <Link 
                    href={`/articles?vertical=${vertical}`}
                    className="ml-auto text-sm text-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  {sortedCategories.map(category => {
                    const categoryArticles = categories[category];
                    
                    return (
                      <div key={category} className="border rounded-lg p-4">
                        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                          {category}
                          <span className="text-xs text-muted-foreground font-normal">
                            ({categoryArticles.length})
                          </span>
                        </h3>
                        <ul className="space-y-2">
                          {categoryArticles.slice(0, 10).map(article => (
                            <li key={article.id}>
                              <Link
                                href={`/${vertical}/article/${article.slug}`}
                                className="text-sm hover:text-primary hover:underline line-clamp-1"
                                title={article.title}
                              >
                                {article.title}
                              </Link>
                            </li>
                          ))}
                          {categoryArticles.length > 10 && (
                            <li className="text-sm text-muted-foreground pt-1">
                              + {categoryArticles.length - 10} more articles
                            </li>
                          )}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </main>

        <section className="mt-12 pt-8 border-t text-center text-sm text-muted-foreground">
          <p>
            Looking for a specific vehicle? <Link href="/rv/search" className="text-primary hover:underline">Search our inventory</Link> of RVs, boats, ATVs, and more.
          </p>
        </section>
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
}
