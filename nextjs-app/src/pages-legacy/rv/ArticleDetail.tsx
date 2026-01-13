import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Clock, Calendar, ArrowLeft, Share2, ChevronRight } from "lucide-react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { ArticleStructuredData } from "@/components/VehicleStructuredData";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { sanitizeHtml } from "@/lib/sanitize";

interface Article {
  id: string;
  title: string;
  slug: string;
  description: string;
  content: string;
  category: string;
  imageUrl: string;
  readTime: string;
  status: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function ArticleDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const { data: articleData, isLoading } = useQuery<{ article: Article }>({
    queryKey: ["/api/articles", slug],
    queryFn: async () => {
      const res = await fetch(`/api/articles/${slug}`);
      if (!res.ok) {
        throw new Error("Failed to fetch article");
      }
      return res.json();
    },
    enabled: !!slug,
  });

  const article = articleData?.article;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: article?.title,
          text: article?.description,
          url: window.location.href,
        });
      } catch (error) {
        console.error("Share failed:", error);
      }
    } else {
      // Fallback: copy to clipboard
      await navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link copied!",
        description: "Article link copied to clipboard",
      });
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        {isLoading ? (
          <div className="container mx-auto px-4 py-6 max-w-4xl">
            <Skeleton className="h-12 w-3/4 mb-4" />
            <Skeleton className="h-6 w-1/2 mb-8" />
            <Skeleton className="h-96 w-full mb-8" />
            <Skeleton className="h-6 w-full mb-2" />
            <Skeleton className="h-6 w-full mb-2" />
            <Skeleton className="h-6 w-3/4" />
          </div>
        ) : article ? (
          <>
            <ArticleStructuredData
              article={{
                id: article.id,
                title: article.title,
                description: article.description,
                content: article.content,
                imageUrl: article.imageUrl,
                publishedAt: article.publishedAt,
                updatedAt: article.updatedAt,
              }}
              url={window.location.href}
            />
            <div className="bg-white dark:bg-background pt-24 lg:pt-32">
              <HeroAdSection>
                <AdZone zoneKey="article-top" className="flex justify-center" />
              </HeroAdSection>
            </div>
            {/* Hero Section with Featured Image */}
            <div className="relative h-[50vh] min-h-[400px] max-h-[600px] overflow-hidden bg-muted">
              {article.imageUrl && (
                <>
                  <img
                    src={article.imageUrl}
                    alt={article.title}
                    className="w-full h-full object-cover"
                    data-testid="img-article-hero"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                </>
              )}
              
              {/* Title Overlay */}
              <div className="absolute inset-0 flex items-end">
                <div className="max-w-4xl mx-auto px-4 md:px-8 pb-12 w-full">
                  <Badge className="mb-4 bg-primary text-primary-foreground" data-testid="badge-category">
                    {article.category}
                  </Badge>
                  <h1
                    className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4 drop-shadow-lg"
                    data-testid="text-article-title"
                  >
                    {article.title}
                  </h1>
                  <div className="flex items-center gap-4 text-sm text-white/90">
                    <span className="flex items-center gap-1" data-testid="text-read-time">
                      <Clock className="w-4 h-4" />
                      {article.readTime}
                    </span>
                    {article.publishedAt && (
                      <span className="flex items-center gap-1" data-testid="text-published-date">
                        <Calendar className="w-4 h-4" />
                        {formatDate(article.publishedAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Article Content */}
            <article className="max-w-4xl mx-auto px-4 md:px-8 py-12">
              {/* Breadcrumb */}
              <BreadcrumbNav
                items={[
                  { label: "Home", href: "/rv" },
                  { label: "Articles", href: "/rv" },
                  { label: article.title },
                ]}
                className="mb-8"
              />

              {/* Description */}
              <p
                className="text-xl md:text-2xl text-muted-foreground mb-8 leading-relaxed"
                data-testid="text-article-description"
              >
                {article.description}
              </p>

              {/* Share Button */}
              <div className="flex items-center justify-between mb-8 pb-8 border-b">
                <Button
                  variant="ghost"
                  onClick={() => setLocation("/rv")}
                  data-testid="button-back-to-resources"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to RV Homepage
                </Button>
                <Button
                  variant="outline"
                  onClick={handleShare}
                  data-testid="button-share-article"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Share Article
                </Button>
              </div>

              {/* Article Body */}
              <div
                className="prose prose-lg dark:prose-invert max-w-none prose-headings:font-bold prose-h2:text-3xl prose-h2:mt-12 prose-h2:mb-4 prose-h3:text-2xl prose-h3:mt-8 prose-h3:mb-3 prose-p:leading-relaxed prose-p:mb-4 prose-img:rounded-lg prose-img:shadow-md prose-a:text-primary prose-a:no-underline hover:prose-a:underline prose-strong:text-foreground prose-ul:my-6 prose-ol:my-6"
                data-testid="content-article"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(article.content) }}
              />

              {/* Ad Zone - Article Bottom */}
              <div className="py-6 flex justify-center">
                <AdZone zoneKey="article-bottom" />
              </div>

              {/* Article Footer */}
              <footer className="mt-16 pt-8 border-t">
                <div className="bg-muted/20 rounded-lg p-6 mb-8">
                  <h3 className="font-bold text-lg mb-2">Enjoyed this article?</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Share it with your fellow RV enthusiasts and help spread the knowledge!
                  </p>
                  <Button
                    onClick={handleShare}
                    data-testid="button-share-article-bottom"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Share Article
                  </Button>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-between">
                  <Button
                    variant="outline"
                    onClick={() => setLocation("/rv")}
                    data-testid="button-back-to-resources-bottom"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to RV Homepage
                  </Button>
                  <Button
                    onClick={() => setLocation("/rv/search")}
                    data-testid="button-browse-rvs"
                  >
                    Browse RVs
                    <ChevronRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </footer>
            </article>
          </>
        ) : (
          <div className="container mx-auto px-4 py-6 text-center">
            <h2 className="text-2xl font-bold mb-4">Article Not Found</h2>
            <p className="text-muted-foreground mb-6">
              The article you're looking for doesn't exist or has been removed.
            </p>
            <Button onClick={() => setLocation("/rv")} data-testid="button-back-to-resources">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to RV Homepage
            </Button>
          </div>
        )}
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
