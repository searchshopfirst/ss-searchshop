import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, RefreshCw, Search, Sparkles } from "lucide-react";

interface SmartRecommendationsProps {
  recommendations: {
    refinements: string[];
    alternatives: string[];
    insights: string[];
  };
  onApplyRefinement?: (refinement: string) => void;
  onExploreAlternative?: (alternative: string) => void;
}

export function SmartRecommendations({ 
  recommendations, 
  onApplyRefinement,
  onExploreAlternative 
}: SmartRecommendationsProps) {
  return (
    <Card data-testid="card-smart-recommendations" className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-primary" />
          AI Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Key Insights */}
        {recommendations.insights.length > 0 && (
          <div>
            <p className="text-sm font-medium mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Key Insights
            </p>
            <div className="space-y-2">
              {recommendations.insights.map((insight, index) => (
                <div 
                  key={index}
                  className="bg-amber-500/10 border border-amber-500/20 rounded-md p-3"
                  data-testid={`insight-${index}`}
                >
                  <p className="text-sm">{insight}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Refine Your Search */}
        {recommendations.refinements.length > 0 && (
          <div className="pt-4 border-t">
            <p className="text-sm font-medium mb-3 flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
              Refine Your Search
            </p>
            <div className="space-y-2">
              {recommendations.refinements.map((refinement, index) => (
                <div 
                  key={index}
                  className="flex items-start gap-2 p-3 rounded-md bg-secondary/50 hover-elevate"
                  data-testid={`refinement-${index}`}
                >
                  <div className="flex-1">
                    <p className="text-sm">{refinement}</p>
                  </div>
                  {onApplyRefinement && (
                    <Button 
                      size="sm"
                      variant="outline"
                      onClick={() => onApplyRefinement(refinement)}
                      data-testid={`button-apply-refinement-${index}`}
                    >
                      Apply
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Alternative Searches */}
        {recommendations.alternatives.length > 0 && (
          <div className="pt-4 border-t">
            <p className="text-sm font-medium mb-3 flex items-center gap-2">
              <Search className="w-4 h-4" />
              You Might Also Like
            </p>
            <div className="space-y-2">
              {recommendations.alternatives.map((alternative, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className="w-full justify-start text-left h-auto py-3 px-4"
                  onClick={() => onExploreAlternative?.(alternative)}
                  data-testid={`button-alternative-${index}`}
                >
                  <div className="flex items-start gap-2 w-full">
                    <Badge variant="secondary" className="shrink-0">
                      Alternative
                    </Badge>
                    <span className="text-sm flex-1 break-words">{alternative}</span>
                  </div>
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {recommendations.refinements.length === 0 && 
         recommendations.alternatives.length === 0 && 
         recommendations.insights.length === 0 && (
          <div className="text-center py-6 text-muted-foreground">
            <Lightbulb className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No recommendations available at the moment</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
