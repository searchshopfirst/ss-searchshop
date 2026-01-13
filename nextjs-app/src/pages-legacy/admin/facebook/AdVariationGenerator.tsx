/**
 * Ad Variation Generator Page
 * 
 * AI-powered tool for generating ad creative variations
 * with stock image integration from Unsplash.
 */

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { 
  Wand2, 
  Sparkles,
  Image as ImageIcon,
  Copy,
  RefreshCw,
  ArrowLeft
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

interface GeneratedVariation {
  variation_number: number;
  title: string;
  body: string;
  description: string;
  cta: string;
  reasoning: string;
  generated_image_url?: string;
  stock_image_attribution?: {
    photographer: string;
    photographer_url: string;
    pexels_url: string;
  };
}

export default function AdVariationGenerator() {
  const [adName, setAdName] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [originalBody, setOriginalBody] = useState('');
  const [originalDescription, setOriginalDescription] = useState('');
  const [variationCount, setVariationCount] = useState(3);
  const [variationStyle, setVariationStyle] = useState<'conservative' | 'creative' | 'aggressive'>('creative');
  const [useStockImages, setUseStockImages] = useState(false);
  const [variations, setVariations] = useState<GeneratedVariation[]>([]);
  const { toast } = useToast();

  const generateMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/facebook/generate-variations', {
        ad_name: adName,
        original_title: originalTitle,
        original_body: originalBody,
        original_description: originalDescription,
        variations_count: variationCount,
        variation_style: variationStyle,
        use_stock_images: useStockImages,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setVariations(data.variations || data);
      toast({ title: `Generated ${variationCount} variations successfully` });
    },
    onError: (error: any) => {
      toast({ title: error.message || "Failed to generate variations", variant: "destructive" });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/facebook">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
              <Wand2 className="h-6 w-6 text-purple-600" />
              Ad Variation Generator
            </h1>
            <p className="text-muted-foreground">
              Generate AI-powered ad creative variations with optional stock images
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Original Ad Content</CardTitle>
            <CardDescription>
              Enter your existing ad content to generate variations
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="adName">Ad Name / Product</Label>
              <Input
                id="adName"
                placeholder="e.g., Summer RV Sale, New Boat Models"
                value={adName}
                onChange={(e) => setAdName(e.target.value)}
                data-testid="input-ad-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Headline (40 chars max)</Label>
              <Input
                id="title"
                placeholder="Your attention-grabbing headline"
                value={originalTitle}
                onChange={(e) => setOriginalTitle(e.target.value)}
                maxLength={40}
                data-testid="input-title"
              />
              <p className="text-xs text-muted-foreground text-right">
                {originalTitle.length}/40
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="body">Primary Text (125 chars max)</Label>
              <Textarea
                id="body"
                placeholder="Your main ad message"
                value={originalBody}
                onChange={(e) => setOriginalBody(e.target.value)}
                maxLength={125}
                rows={3}
                data-testid="input-body"
              />
              <p className="text-xs text-muted-foreground text-right">
                {originalBody.length}/125
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (30 chars max)</Label>
              <Input
                id="description"
                placeholder="Link description"
                value={originalDescription}
                onChange={(e) => setOriginalDescription(e.target.value)}
                maxLength={30}
                data-testid="input-description"
              />
              <p className="text-xs text-muted-foreground text-right">
                {originalDescription.length}/30
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Number of Variations</Label>
                <Select 
                  value={variationCount.toString()} 
                  onValueChange={(v) => setVariationCount(parseInt(v))}
                >
                  <SelectTrigger data-testid="select-count">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 variations</SelectItem>
                    <SelectItem value="3">3 variations</SelectItem>
                    <SelectItem value="5">5 variations</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Variation Style</Label>
                <Select 
                  value={variationStyle} 
                  onValueChange={(v) => setVariationStyle(v as any)}
                >
                  <SelectTrigger data-testid="select-style">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conservative">Conservative</SelectItem>
                    <SelectItem value="creative">Creative</SelectItem>
                    <SelectItem value="aggressive">Aggressive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Image Options</Label>
              <RadioGroup 
                value={useStockImages ? 'stock' : 'none'} 
                onValueChange={(v) => setUseStockImages(v === 'stock')}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="none" id="none" />
                  <Label htmlFor="none" className="font-normal">Text only (no images)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="stock" id="stock" />
                  <Label htmlFor="stock" className="font-normal flex items-center gap-2">
                    <ImageIcon className="h-4 w-4" />
                    Include Unsplash stock images
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <Button 
              className="w-full" 
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending || !originalBody}
              data-testid="button-generate"
            >
              {generateMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Variations
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Generated Variations</CardTitle>
            <CardDescription>
              AI-generated ad copy variations
            </CardDescription>
          </CardHeader>
          <CardContent>
            {generateMutation.isPending ? (
              <div className="space-y-4">
                {[...Array(variationCount)].map((_, i) => (
                  <div key={i} className="p-4 border rounded-lg space-y-3">
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ))}
              </div>
            ) : variations.length > 0 ? (
              <div className="space-y-4">
                {variations.map((variation) => (
                  <div 
                    key={variation.variation_number}
                    className="p-4 border rounded-lg space-y-3"
                    data-testid={`variation-${variation.variation_number}`}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">
                        Variation {variation.variation_number}
                      </Badge>
                      <Badge variant="secondary">{variation.cta}</Badge>
                    </div>
                    
                    {variation.generated_image_url && (
                      <div className="relative">
                        <img 
                          src={variation.generated_image_url} 
                          alt="Stock image" 
                          className="w-full h-32 object-cover rounded"
                        />
                        {variation.stock_image_attribution && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Photo by{' '}
                            <a 
                              href={variation.stock_image_attribution.photographer_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              {variation.stock_image_attribution.photographer}
                            </a>
                            {' '}on Unsplash
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="font-medium">{variation.title}</p>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => copyToClipboard(variation.title)}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground">{variation.body}</p>
                      <p className="text-xs text-muted-foreground italic">{variation.description}</p>
                    </div>

                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium">Strategy:</span> {variation.reasoning}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Wand2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Enter your ad content and click generate</p>
                <p className="text-sm">AI will create multiple variations</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
