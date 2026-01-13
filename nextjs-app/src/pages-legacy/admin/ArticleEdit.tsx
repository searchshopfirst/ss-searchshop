import { useState, useEffect } from "react";
import { useLocation, useParams, useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ArrowLeft, Save } from "lucide-react";
import type { Article } from "@/lib/db/schema";

export default function ArticleEdit() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const [, isNewArticle] = useRoute("/admin/articles/new");
  const articleId = params.id;
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    content: "",
    description: "",
    category: "",
    imageUrl: "",
    status: "draft" as "draft" | "published" | "archived",
    readTime: "5 min",
  });

  // Fetch article if editing
  const { data: articleData, isLoading: articleLoading } = useQuery<{ article: Article }>({
    queryKey: ["/api/admin/articles", articleId],
    enabled: !isNewArticle && !!articleId,
  });

  // Populate form when editing existing article
  useEffect(() => {
    if (articleData?.article) {
      setFormData({
        title: articleData.article.title,
        slug: articleData.article.slug,
        content: articleData.article.content,
        description: articleData.article.description || "",
        category: articleData.article.category,
        imageUrl: articleData.article.imageUrl || "",
        status: articleData.article.status as "draft" | "published" | "archived",
        readTime: articleData.article.readTime || "5 min",
      });
    }
  }, [articleData]);

  // Auto-generate slug from title
  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .trim();
  };

  const handleTitleChange = (value: string) => {
    setFormData(prev => ({
      ...prev,
      title: value,
      slug: prev.slug || generateSlug(value),
    }));
  };

  const handleSave = async () => {
    // Validation
    if (!formData.title || !formData.slug || !formData.category || !formData.content || !formData.description || !formData.imageUrl || !formData.readTime) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields (Title, Slug, Category, Description, Content, Image URL, Read Time)",
        variant: "destructive",
      });
      return;
    }

    try {
      if (isNewArticle) {
        // Create new article
        await apiRequest("POST", "/api/admin/articles", formData);

        toast({
          title: "Success",
          description: "Article created successfully",
        });
      } else {
        // Update existing article
        await apiRequest("PATCH", `/api/admin/articles/${articleId}`, formData);

        toast({
          title: "Success",
          description: "Article updated successfully",
        });
      }

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["/api/admin/articles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/articles"] });
      
      // Navigate back to admin articles tab
      setLocation("/admin?tab=content");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save article",
        variant: "destructive",
      });
    }
  };

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  if (articleLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-background flex items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/admin?tab=content")}
                data-testid="button-back"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Admin
              </Button>
              <div>
                <h1 className="text-xl font-semibold">
                  {isNewArticle ? "Create New Article" : "Edit Article"}
                </h1>
              </div>
            </div>
            <Button onClick={handleSave} data-testid="button-save-article">
              <Save className="w-4 h-4 mr-2" />
              Save Article
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Article Details</CardTitle>
            <CardDescription>
              Create and manage blog posts and RV tips & advice articles
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                placeholder="Enter article title"
                value={formData.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                data-testid="input-title"
              />
            </div>

            {/* Slug */}
            <div className="space-y-2">
              <Label htmlFor="slug">
                URL Slug <span className="text-destructive">*</span>
              </Label>
              <Input
                id="slug"
                placeholder="article-url-slug"
                value={formData.slug}
                onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value }))}
                data-testid="input-slug"
              />
              <p className="text-sm text-muted-foreground">
                The URL-friendly version of the title (auto-generated but editable)
              </p>
            </div>

            {/* Category and Status */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category">
                  Category <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                >
                  <SelectTrigger id="category" data-testid="select-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Accessories & Gear">Accessories & Gear</SelectItem>
                    <SelectItem value="Boating">Boating</SelectItem>
                    <SelectItem value="Buying">Buying</SelectItem>
                    <SelectItem value="Buying Guides">Buying Guides</SelectItem>
                    <SelectItem value="Camping">Camping</SelectItem>
                    <SelectItem value="Comparison">Comparison</SelectItem>
                    <SelectItem value="Destinations">Destinations</SelectItem>
                    <SelectItem value="Events">Events</SelectItem>
                    <SelectItem value="Finance">Finance</SelectItem>
                    <SelectItem value="How To">How To</SelectItem>
                    <SelectItem value="Industry News">Industry News</SelectItem>
                    <SelectItem value="Insurance">Insurance</SelectItem>
                    <SelectItem value="Lifestyle">Lifestyle</SelectItem>
                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                    <SelectItem value="Manufacturer Spotlight">Manufacturer Spotlight</SelectItem>
                    <SelectItem value="News">News</SelectItem>
                    <SelectItem value="Product Review">Product Review</SelectItem>
                    <SelectItem value="RV Lifestyle">RV Lifestyle</SelectItem>
                    <SelectItem value="RVing">RVing</SelectItem>
                    <SelectItem value="Reviews">Reviews</SelectItem>
                    <SelectItem value="Safety">Safety</SelectItem>
                    <SelectItem value="Selling">Selling</SelectItem>
                    <SelectItem value="Technology">Technology</SelectItem>
                    <SelectItem value="Tips & Tricks">Tips & Tricks</SelectItem>
                    <SelectItem value="Towing">Towing</SelectItem>
                    <SelectItem value="Travel">Travel</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, status: value as any }))}
                >
                  <SelectTrigger id="status" data-testid="select-status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">
                Description <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="description"
                placeholder="Brief summary of the article (shown in listings)"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
                data-testid="input-description"
              />
            </div>

            {/* Content */}
            <div className="space-y-2">
              <Label htmlFor="content">
                Content <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="content"
                placeholder="Article content (Markdown supported)"
                value={formData.content}
                onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
                rows={15}
                className="font-mono text-sm"
                data-testid="input-content"
              />
              <p className="text-sm text-muted-foreground">
                You can use Markdown formatting for headings, lists, links, etc.
              </p>
            </div>

            {/* Featured Image and Read Time */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="imageUrl">
                  Featured Image URL <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="imageUrl"
                  placeholder="https://example.com/image.jpg"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, imageUrl: e.target.value }))}
                  data-testid="input-image-url"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="readTime">
                  Read Time <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="readTime"
                  placeholder="5 min"
                  value={formData.readTime}
                  onChange={(e) => setFormData(prev => ({ ...prev, readTime: e.target.value }))}
                  data-testid="input-read-time"
                />
                <p className="text-sm text-muted-foreground">
                  e.g., "5 min", "10 min", "15 min"
                </p>
              </div>
            </div>


            {/* Save Button (Mobile) */}
            <div className="flex justify-end pt-4 border-t">
              <Button onClick={handleSave} data-testid="button-save-article-bottom">
                <Save className="w-4 h-4 mr-2" />
                Save Article
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
