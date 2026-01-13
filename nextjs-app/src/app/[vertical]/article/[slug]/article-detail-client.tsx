"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { Clock, Calendar, ArrowLeft, Share2, ChevronRight, Car, Search, Tag } from "lucide-react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { DealerShowcase } from "@/components/DealerShowcase";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { ArticleStructuredData } from "@/components/VehicleStructuredData";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { normalizeArticleContent } from "@/lib/sanitize";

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
  vertical?: string;
  vehicleYear?: number | null;
  vehicleMake?: string | null;
  vehicleModel?: string | null;
  vehicleFloorplan?: string | null;
}

export default function ArticleDetailClient() {
  const params = useParams<{ slug: string; vertical: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const slug = params?.slug;
  const vertical = params?.vertical || 'rv';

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
              url={typeof window !== 'undefined' ? window.location.href : ''}
            />
            <HeroAdSection>
              <AdZone zoneKey="article-top" className="w-full max-w-6xl" />
            </HeroAdSection>
            <article className="container mx-auto px-4 md:px-8 pt-6 pb-8 max-w-6xl">
              <BreadcrumbNav
                items={[
                  { label: "Home", href: `/${vertical}` },
                  { label: "Articles", href: `/${vertical}` },
                  { label: article.title },
                ]}
                className="mb-6"
              />
              
              {/* Article Header */}
              <header className="mb-8">
                <Badge className="mb-4 bg-primary text-primary-foreground" data-testid="badge-category">
                  {article.category}
                </Badge>
                <h1
                  className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-wide mb-4"
                  data-testid="text-article-title"
                >
                  {article.title}
                </h1>
                <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-6">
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
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleShare}
                    className="ml-auto"
                    data-testid="button-share-article-top"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Share
                  </Button>
                </div>
                
                {/* Featured Image */}
                {article.imageUrl && (
                  <div className="relative w-full aspect-[16/9] md:aspect-[21/9] rounded-lg overflow-hidden bg-muted">
                    <img
                      src={article.imageUrl}
                      alt={article.title}
                      className="w-full h-full object-cover"
                      data-testid="img-article-featured"
                    />
                  </div>
                )}
              </header>

              <div
                className="article-content prose prose-lg dark:prose-invert max-w-none prose-headings:font-bold prose-headings:normal-case prose-headings:no-underline prose-h2:text-2xl prose-h2:mt-6 prose-h2:mb-3 prose-h3:text-xl prose-h3:mt-5 prose-h3:mb-2 prose-p:leading-relaxed prose-p:mb-3 prose-p:mt-0 prose-img:rounded-lg prose-img:shadow-md prose-a:text-primary prose-a:no-underline hover:prose-a:underline prose-strong:text-foreground prose-ul:my-3 prose-ol:my-3 prose-li:my-0.5 [&_br]:hidden [&_h1_u]:no-underline [&_h2_u]:no-underline [&_h3_u]:no-underline [&_h4_u]:no-underline"
                data-testid="content-article"
                dangerouslySetInnerHTML={{ __html: normalizeArticleContent(article.content) }}
              />

              <div className="py-6">
                <DealerShowcase zoneKey="article-bottom" variant="compact" />
              </div>

              <footer className="mt-16 pt-8 border-t">
                <div className="bg-muted/20 rounded-lg p-6 mb-8">
                  <h3 className="font-bold text-lg mb-2">Enjoyed this article?</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Share it with your fellow {vertical.toUpperCase()} enthusiasts and help spread the knowledge!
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
                    onClick={() => router.push(`/${vertical}`)}
                    data-testid="button-back-to-resources-bottom"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to {vertical.toUpperCase()} Homepage
                  </Button>
                  <Button
                    onClick={() => router.push(`/${vertical}/search`)}
                    data-testid="button-browse-rvs"
                  >
                    Browse {vertical.toUpperCase()}s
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
            <Button onClick={() => router.push(`/${vertical}`)} data-testid="button-back-to-resources">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to {vertical.toUpperCase()} Homepage
            </Button>
          </div>
        )}
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
