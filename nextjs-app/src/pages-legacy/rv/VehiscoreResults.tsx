import { useEffect, useState } from "react";
import { useSearch, useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMatchScoreColor, getMatchScoreBadge, getMatchScoreLabel } from "@shared/vehiscore-config";
import { ArrowLeft, Star, ExternalLink, Sparkles, Info, Bookmark, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, X } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@/hooks/use-user";
import { useSignupPrompt } from "@/contexts/signup-prompt-context";
import confetti from "canvas-confetti";
import { HeaderSpacer } from "@/components/layout/HeaderSpacer";

interface MatchResult {
  vehicle: {
    id: string;
    name: string;
    year: number;
    price: number;
    mileage?: string;
    image?: string;
    shopType: string;
  };
  score: number;
  reasons: string[];
  mismatches: string[];
  criteriaBreakdown?: Array<{
    criterion: string;
    userPreference: string;
    vehicleValue: string;
    match: 'perfect' | 'partial' | 'mismatch' | 'neutral';
    score: number;
    weight: number;
  }>;
}

interface QuizResults {
  sessionId: string;
  shopType: string;
  zipCode: string;
  distance: string;
  matches: MatchResult[];
  totalAnalyzed: number;
  answers?: Record<string, any>;
  questions?: Array<{
    id: string;
    text: string;
    type: string;
    options?: Array<{ value: string; label: string }>;
  }>;
  preferenceTests?: Record<string, boolean>;
}

interface CrossShopRecommendation {
  shopType: string;
  reason: string;
  vehicles: Array<{
    id: string;
    name: string;
    year: number;
    price: number;
    image?: string;
    shopType: string;
  }>;
}

export default function VehiscoreResults() {
  const searchParams = new URLSearchParams(useSearch());
  const sessionId = searchParams.get("sessionId");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useUser();
  const { openSignupPrompt } = useSignupPrompt();
  
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [hasShownPrompt, setHasShownPrompt] = useState(false);

  const { data: results, isLoading } = useQuery<QuizResults>({
    queryKey: ["/api/vehiscore/results", sessionId],
    enabled: !!sessionId,
  });

  const { data: crossShopData, isLoading: loadingCrossShop } = useQuery<{ 
    currentShopType: string; 
    recommendations: CrossShopRecommendation[] 
  }>({
    queryKey: ["/api/vehiscore/results", sessionId, "cross-shop"],
    enabled: !!sessionId && !!results,
  });

  // Save search mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!results) throw new Error("No results to save");
      return apiRequest("/api/vehiscore/saved", "POST", {
        name: saveName,
        shopType: results.shopType,
        answers: results.answers || {},
        matchCount: results.matches.length,
        matchSessionId: results.sessionId,
      });
    },
    onSuccess: () => {
      setSaveDialogOpen(false);
      setSaveName("");
      queryClient.invalidateQueries({ queryKey: ["/api/vehiscore/saved"] });
      toast({
        title: "Search Saved!",
        description: "You can view your saved searches anytime from your account",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save search. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Celebrate if we have an excellent match
  useEffect(() => {
    if (results && results.matches && results.matches[0] && results.matches[0].score >= 90) {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
  }, [results]);

  // Prompt anonymous users to save their Vehiscore results
  useEffect(() => {
    if (results && results.matches && results.matches.length > 0 && !user && !hasShownPrompt) {
      setHasShownPrompt(true);
      setTimeout(() => {
        openSignupPrompt('vehiscore');
      }, 3000);
    }
  }, [results, user, hasShownPrompt, openSignupPrompt]);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  if (!sessionId) {
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <HeaderSpacer />
        <main className="flex-1 flex items-center justify-center p-4">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>No Session Found</CardTitle>
              <CardDescription>
                Please start a new Vehiscore quiz to see results.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={() => setLocation("/vehiscore")} 
                className="bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate"
                data-testid="button-start-new"
              >
                Start New Quiz
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <HeaderSpacer />
        <main className="flex-1 py-6 px-4">
          <div className="max-w-screen-2xl mx-auto">
            <div className="mb-8">
              <Skeleton className="h-8 w-64 mb-4" />
              <Skeleton className="h-4 w-96" />
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-48 w-full mb-4" />
                    <Skeleton className="h-6 w-3/4" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-2/3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!results || results.matches.length === 0) {
    const formatAnswerValue = (questionId: string, value: any, question?: any): string => {
      if (value === null || value === undefined) return "Not specified";
      
      if (questionId === 'budget') {
        const numValue = Number(value);
        if (isNaN(numValue)) return "Not specified";
        return `$${numValue.toLocaleString()}`;
      }
      
      if (questionId === 'distance') {
        const numValue = Number(value);
        if (isNaN(numValue)) return "Not specified";
        return `${numValue} miles`;
      }
      
      if (questionId === 'year-range') {
        if (typeof value === 'object' && value !== null && 'min' in value && 'max' in value) {
          return `${value.min} - ${value.max}`;
        }
        return "Not specified";
      }
      
      if (questionId === 'length-preference' || questionId === 'length-range') {
        if (typeof value === 'object' && value !== null) {
          if ('min' in value && 'max' in value) {
            return `${value.min} - ${value.max} ft`;
          }
          if ('preference' in value) {
            return value.preference;
          }
        }
        return String(value);
      }
      
      if (Array.isArray(value)) {
        if (value.length === 0) return "Not specified";
        // Find labels from question options
        if (question?.options) {
          const labels = value.map(v => {
            const option = question.options.find((o: any) => o.value === v);
            return option?.label || v;
          });
          return labels.join(", ");
        }
        return value.join(", ");
      }
      
      if (question?.options) {
        const option = question.options.find((o: any) => o.value === value);
        return option?.label || String(value);
      }
      
      if (typeof value === 'object' && value !== null) {
        return JSON.stringify(value);
      }
      
      return String(value);
    };

    const getQuestionLabel = (questionId: string, question?: any): string => {
      if (question?.text) return question.text;
      
      const labels: Record<string, string> = {
        'budget': 'Budget',
        'distance': 'Search Radius',
        'condition': 'Condition',
        'year-range': 'Year Range',
        'rv-type': 'RV Type',
        'experience-level': 'Experience Level',
        'primary-use': 'Primary Use',
        'trip-duration': 'Trip Duration',
        'sleeps': 'Sleeps',
        'slide-outs': 'Slide-outs',
        'length-preference': 'Length Preference',
        'towing-preference': 'Towing Preference',
        'preferred-brands': 'Preferred Brands',
      };
      return labels[questionId] || questionId;
    };

    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <HeaderSpacer />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-6 h-6 text-amber-500" />
                  <CardTitle>No Matches Found</CardTitle>
                </div>
                <CardDescription>
                  We couldn't find any vehicles matching your criteria. Your preferences might be too specific, or there may not be inventory available in your area.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Preferences Summary */}
                {results?.answers && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3">Your Search Criteria</h3>
                    <div className="space-y-2">
                      {/* Location (no indicator - not a blocking preference) */}
                      <div className="flex items-center gap-3 p-3 bg-muted rounded-md hover-elevate">
                        <div className="flex-1">
                          <div className="text-sm font-medium">Search Location</div>
                          <div className="text-sm text-muted-foreground">
                            ZIP: {results.zipCode} • Within {results.distance} miles
                          </div>
                        </div>
                        <Button 
                          size="sm" 
                          variant="ghost"
                          onClick={() => setLocation("/vehiscore")}
                          data-testid="button-edit-location"
                        >
                          Edit
                        </Button>
                      </div>

                      {/* Budget (with indicator if tested) */}
                      {results.answers.budget && (
                        <div className="flex items-center gap-3 p-3 bg-muted rounded-md hover-elevate">
                          {results.preferenceTests && results.preferenceTests['budget'] !== undefined && (
                            <div className="flex-shrink-0">
                              {results.preferenceTests['budget'] ? (
                                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" data-testid="icon-budget-pass" />
                              ) : (
                                <X className="w-5 h-5 text-red-600 dark:text-red-400" data-testid="icon-budget-fail" />
                              )}
                            </div>
                          )}
                          <div className="flex-1">
                            <div className="text-sm font-medium">Budget</div>
                            <div className="text-sm text-muted-foreground">
                              {formatAnswerValue('budget', results.answers.budget)}
                            </div>
                          </div>
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => setLocation(`/vehiscore?editQuestion=budget&sessionId=${results.sessionId}`)}
                            data-testid="button-edit-budget"
                          >
                            Edit
                          </Button>
                        </div>
                      )}

                      {/* Other Preferences */}
                      {Object.entries(results.answers)
                        .filter(([key]) => !['zipCode', 'distance', 'budget'].includes(key))  // Exclude location and budget (shown above)
                        .map(([key, value]) => {
                          const question = results.questions?.find(q => q.id === key);
                          const label = getQuestionLabel(key, question);
                          const displayValue = formatAnswerValue(key, value, question);
                          
                          // Skip if not specified
                          if (displayValue === "Not specified") return null;
                          
                          return (
                            <div 
                              key={key} 
                              className="flex items-center gap-3 p-3 bg-muted rounded-md hover-elevate"
                            >
                              {results.preferenceTests && results.preferenceTests[key] !== undefined && (
                                <div className="flex-shrink-0">
                                  {results.preferenceTests[key] ? (
                                    <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" data-testid={`icon-${key}-pass`} />
                                  ) : (
                                    <X className="w-5 h-5 text-red-600 dark:text-red-400" data-testid={`icon-${key}-fail`} />
                                  )}
                                </div>
                              )}
                              <div className="flex-1">
                                <div className="text-sm font-medium">{label}</div>
                                <div className="text-sm text-muted-foreground">{displayValue}</div>
                              </div>
                              <Button 
                                size="sm" 
                                variant="ghost"
                                onClick={() => setLocation(`/vehiscore?editQuestion=${key}&sessionId=${results.sessionId}`)}
                                data-testid={`button-edit-${key}`}
                              >
                                Edit
                              </Button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Suggestions */}
                <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <h3 className="text-sm font-semibold mb-2 text-blue-900 dark:text-blue-100">
                    💡 How to Find Matches
                  </h3>
                  <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">
                    {results?.preferenceTests ? 
                      "Red ✗ marks show preferences that are blocking matches. Try adjusting these first:" :
                      "Try adjusting your preferences to find matches:"
                    }
                  </p>
                  <ul className="space-y-1.5 text-sm text-blue-800 dark:text-blue-200">
                    {results?.preferenceTests && Object.entries(results.preferenceTests).some(([_, passes]) => !passes) ? (
                      <>
                        {!results.preferenceTests['budget'] && results.preferenceTests['budget'] !== undefined && (
                          <li className="flex items-start gap-2">
                            <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                            <span><strong>Budget:</strong> Try increasing your budget or expanding the range</span>
                          </li>
                        )}
                        {!results.preferenceTests['preferred-brands'] && results.preferenceTests['preferred-brands'] !== undefined && (
                          <li className="flex items-start gap-2">
                            <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                            <span><strong>Brands:</strong> Remove brand preferences to see more options</span>
                          </li>
                        )}
                        {!results.preferenceTests['condition'] && results.preferenceTests['condition'] !== undefined && (
                          <li className="flex items-start gap-2">
                            <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                            <span><strong>Condition:</strong> Consider both new and used vehicles</span>
                          </li>
                        )}
                        {!results.preferenceTests['year-range'] && results.preferenceTests['year-range'] !== undefined && (
                          <li className="flex items-start gap-2">
                            <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                            <span><strong>Year Range:</strong> Expand your year preferences</span>
                          </li>
                        )}
                      </>
                    ) : (
                      <>
                        <li className="flex items-start gap-2">
                          <span className="text-blue-600 dark:text-blue-400 mt-0.5">•</span>
                          <span>Increase your search radius to see vehicles from nearby areas</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-blue-600 dark:text-blue-400 mt-0.5">•</span>
                          <span>Try adjusting multiple preferences together</span>
                        </li>
                      </>
                    )}
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground text-center">
                    💡 Click "Edit" next to any preference with a red ✗ to adjust it
                  </p>
                  <Button 
                    onClick={() => setLocation(`/vehiscore?shopType=${results?.shopType}`)} 
                    className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate" 
                    data-testid="button-try-again"
                  >
                    Start Fresh Search
                  </Button>
                  <Button 
                    onClick={() => setLocation(`/${results?.shopType || 'rv'}/search`)} 
                    variant="outline" 
                    className="w-full" 
                    data-testid="button-browse-all"
                  >
                    Browse All {results?.shopType?.toUpperCase() || 'RV'} Vehicles
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const topMatch = results.matches[0];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <HeaderSpacer />
      <main className="flex-1 py-6 px-4">
        <div className="max-w-screen-2xl mx-auto">
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <Button
                variant="ghost"
                onClick={() => setLocation("/vehiscore")}
                data-testid="button-back-to-search"
              >
                <ArrowLeft className="mr-2 w-4 h-4" />
                Start New Search
              </Button>
              
              <Button
                variant="outline"
                onClick={() => {
                  if (user) {
                    setSaveDialogOpen(true);
                  } else {
                    openSignupPrompt('vehiscore');
                  }
                }}
                data-testid="button-save-search"
              >
                <Bookmark className="mr-2 w-4 h-4" />
                Save Search
              </Button>
            </div>

            <div className="flex items-center gap-2 mb-2">
              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white border border-[#A770EF]/20 shadow-sm">
                <img 
                  src="/images/vehiscore-v-logo.png" 
                  alt="Vehiscore" 
                  className="w-5 h-5 object-contain"
                />
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-[#5B89FF] to-[#A770EF] bg-clip-text text-transparent">Your Vehiscore Results</h1>
            </div>
            <p className="text-muted-foreground">
              Found {results.matches.length} vehicles matching your preferences
              {results.totalAnalyzed > results.matches.length && ` (analyzed ${results.totalAnalyzed} total)`}
            </p>
          </div>

          {topMatch.score >= 90 && (
            <Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border-green-200 dark:border-green-800">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 text-green-600 dark:text-green-400" />
                  <CardTitle className="text-green-900 dark:text-green-100">Perfect Match Found!</CardTitle>
                </div>
                <CardDescription className="text-green-700 dark:text-green-300">
                  We found an excellent vehicle that matches your requirements with a {topMatch.score}% compatibility score!
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.matches.map((match, index) => (
              <Card key={match.vehicle.id} className="overflow-hidden" data-testid={`card-match-${index}`}>
                <div className="aspect-video bg-muted relative">
                  {match.vehicle.image ? (
                    <img
                      src={match.vehicle.image}
                      alt={match.vehicle.name}
                      className="w-full h-full object-cover"
                      data-testid={`img-vehicle-${index}`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <div className="text-center">
                        <div className="text-4xl mb-2">📷</div>
                        <div className="text-sm">No Image Available</div>
                      </div>
                    </div>
                  )}
                  <div className="absolute top-0 right-0">
                    <div className={`${getMatchScoreBadge(match.score)} px-4 py-2 rounded-bl-lg shadow-lg font-bold text-lg`} data-testid={`badge-score-${index}`}>
                      <div className="flex items-center gap-2">
                        <Star className="w-5 h-5 fill-current" />
                        <span>{match.score}%</span>
                      </div>
                      <div className="text-xs font-normal opacity-90">Match</div>
                    </div>
                  </div>
                </div>
                
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle className="text-lg" data-testid={`text-name-${index}`}>
                        {match.vehicle.name}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        <span className="text-xl font-bold text-foreground" data-testid={`text-price-${index}`}>
                          {match.vehicle.price > 0 ? `$${match.vehicle.price.toLocaleString()}` : 'Call for Price'}
                        </span>
                        {match.vehicle.mileage && (
                          <span className="text-sm ml-2">• {match.vehicle.mileage}</span>
                        )}
                      </CardDescription>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-sm font-medium ${getMatchScoreColor(match.score)}`}>
                        {getMatchScoreLabel(match.score)}
                      </span>
                      <span className="text-sm font-bold">{match.score}%</span>
                    </div>
                    <Progress value={match.score} className="h-2" />
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {/* Why it matches */}
                  <div>
                    <div className="flex items-center gap-1 mb-2 text-sm font-medium text-green-700 dark:text-green-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Why it matches:</span>
                    </div>
                    <ul className="space-y-1.5 text-sm">
                      {match.reasons.map((reason, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                          <span className="text-foreground">{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* What doesn't match */}
                  {match.mismatches && match.mismatches.length > 0 && (
                    <div>
                      <button
                        onClick={() => setExpandedCards({
                          ...expandedCards,
                          [match.vehicle.id]: !expandedCards[match.vehicle.id]
                        })}
                        className="flex items-center gap-1 mb-2 text-sm font-medium text-amber-700 dark:text-amber-400 hover-elevate w-full justify-between px-2 py-1 rounded-md"
                        data-testid={`button-toggle-mismatches-${index}`}
                      >
                        <div className="flex items-center gap-1">
                          <AlertCircle className="w-4 h-4" />
                          <span>Tradeoffs ({match.mismatches.length})</span>
                        </div>
                        {expandedCards[match.vehicle.id] ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      
                      {expandedCards[match.vehicle.id] && (
                        <ul className="space-y-1.5 text-sm">
                          {match.mismatches.map((mismatch, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-amber-600 dark:text-amber-400 mt-0.5">⚠</span>
                              <span className="text-muted-foreground">{mismatch}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Complete Criteria Breakdown */}
                  {match.criteriaBreakdown && match.criteriaBreakdown.length > 0 && (
                    <div className="border-t pt-3">
                      <button
                        onClick={() => setExpandedCards({
                          ...expandedCards,
                          [`criteria-${match.vehicle.id}`]: !expandedCards[`criteria-${match.vehicle.id}`]
                        })}
                        className="flex items-center gap-1 mb-2 text-sm font-medium text-primary hover-elevate w-full justify-between px-2 py-1 rounded-md"
                        data-testid={`button-toggle-criteria-${index}`}
                      >
                        <div className="flex items-center gap-1">
                          <Info className="w-4 h-4" />
                          <span>Match Details ({match.criteriaBreakdown.length} criteria)</span>
                        </div>
                        {expandedCards[`criteria-${match.vehicle.id}`] ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      
                      {expandedCards[`criteria-${match.vehicle.id}`] && (
                        <div className="space-y-2 text-xs">
                          {match.criteriaBreakdown.map((criterion, i) => {
                            // Determine match status label and styling
                            const getMatchLabel = (matchType: string) => {
                              switch (matchType) {
                                case 'perfect': return 'Perfect Match';
                                case 'partial': return 'Close Match';
                                case 'mismatch': return 'Doesn\'t Match';
                                case 'neutral': return 'Not Specified';
                                default: return 'Unknown';
                              }
                            };

                            const getMatchIcon = (matchType: string) => {
                              switch (matchType) {
                                case 'perfect': return <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />;
                                case 'partial': return <AlertCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
                                case 'mismatch': return <X className="w-4 h-4 text-red-600 dark:text-red-400" />;
                                case 'neutral': return <Info className="w-4 h-4 text-gray-600 dark:text-gray-400" />;
                                default: return null;
                              }
                            };

                            const getBgColor = (matchType: string) => {
                              switch (matchType) {
                                case 'perfect': return 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800';
                                case 'partial': return 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800';
                                case 'mismatch': return 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800';
                                case 'neutral': return 'bg-gray-50 dark:bg-gray-900/30 border-gray-200 dark:border-gray-700';
                                default: return 'bg-muted/30';
                              }
                            };

                            return (
                              <div key={i} className={`rounded-md p-3 border ${getBgColor(criterion.match)}`}>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <div className="font-semibold text-foreground flex items-center gap-2">
                                    {getMatchIcon(criterion.match)}
                                    <span>{criterion.criterion}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge 
                                      variant={criterion.match === 'perfect' ? 'default' : 'secondary'}
                                      className="text-xs"
                                    >
                                      {getMatchLabel(criterion.match)}
                                    </Badge>
                                  </div>
                                </div>
                                
                                <div className="space-y-1.5">
                                  <div className="flex items-start gap-2">
                                    <span className="text-muted-foreground font-medium min-w-fit">Your preference:</span>
                                    <span className="text-foreground">{criterion.userPreference}</span>
                                  </div>
                                  <div className="flex items-start gap-2">
                                    <span className="text-muted-foreground font-medium min-w-fit">This vehicle:</span>
                                    <span className="text-foreground">{criterion.vehicleValue}</span>
                                  </div>
                                  
                                  <div className="flex items-center justify-between pt-1.5 border-t border-current/10">
                                    <span className="text-muted-foreground">Score contribution:</span>
                                    <div className="flex items-center gap-2">
                                      <span className={`font-bold ${
                                        criterion.match === 'perfect' ? 'text-green-600 dark:text-green-400' :
                                        criterion.match === 'partial' ? 'text-blue-600 dark:text-blue-400' :
                                        criterion.match === 'mismatch' ? 'text-red-600 dark:text-red-400' :
                                        'text-gray-600 dark:text-gray-400'
                                      }`}>
                                        {criterion.score}%
                                      </span>
                                      <span className="text-muted-foreground text-xs">({criterion.weight}% of total)</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                          
                          <div className="mt-3 p-2 bg-muted/30 rounded-md text-xs text-muted-foreground">
                            <div className="font-semibold mb-1">Legend:</div>
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-3 h-3 text-green-600 dark:text-green-400" />
                                <span><strong>Perfect Match:</strong> Meets your criteria exactly</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <AlertCircle className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                <span><strong>Close Match:</strong> Slightly outside your range but still considered</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <X className="w-3 h-3 text-red-600 dark:text-red-400" />
                                <span><strong>Doesn't Match:</strong> Outside your preferred criteria</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Info className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                                <span><strong>Not Specified:</strong> Information unavailable in listing</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <Link href={`/rv/vehicle/${match.vehicle.id}`}>
                    <Button 
                      className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate" 
                      data-testid={`button-view-details-${index}`}
                    >
                      View Details
                      <ExternalLink className="ml-2 w-4 h-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Phase 3E: Cross-Shop Recommendations */}
          {crossShopData && crossShopData.recommendations.length > 0 && (
            <div className="mt-12">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-foreground mb-2">You Might Also Like</h2>
                <p className="text-muted-foreground">
                  Based on your preferences, here are some recommendations from other categories
                </p>
              </div>

              <div className="space-y-8">
                {crossShopData.recommendations.map((rec, index) => (
                  <div key={index} className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary" className="text-sm capitalize">
                        {rec.shopType}
                      </Badge>
                      <p className="text-sm text-muted-foreground">{rec.reason}</p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">
                      {rec.vehicles.map((vehicle, vIndex) => (
                        <Card key={vIndex} className="hover-elevate">
                          <CardContent className="p-4">
                            {vehicle.image && (
                              <img
                                src={vehicle.image}
                                alt={vehicle.name}
                                className="w-full h-40 object-cover rounded-md mb-3"
                              />
                            )}
                            <h3 className="font-semibold mb-2 text-foreground">
                              {vehicle.name}
                            </h3>
                            <p className="text-lg font-bold text-primary mb-3">
                              ${vehicle.price.toLocaleString()}
                            </p>
                            <Link href={`/rv/vehicle/${vehicle.id}`}>
                              <Button size="sm" variant="outline" className="w-full">
                                View Details
                              </Button>
                            </Link>
                          </CardContent>
                        </Card>
                      ))}
                    </div>

                    <Link href={`/vehiscore?shopType=${rec.shopType}`}>
                      <Button variant="ghost" size="sm" className="mt-2">
                        See all {rec.shopType} matches
                        <ExternalLink className="ml-2 w-3 h-3" />
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Save Search Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent data-testid="dialog-save-search">
          <DialogHeader>
            <DialogTitle>Save This Search</DialogTitle>
            <DialogDescription>
              Give your search a name so you can easily find and re-run it later
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="search-name">Search Name</Label>
              <Input
                id="search-name"
                placeholder="e.g., Budget RV under $150k"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && saveName.trim()) {
                    saveMutation.mutate();
                  }
                }}
                data-testid="input-search-name"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSaveDialogOpen(false)}
              data-testid="button-cancel-save"
            >
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!saveName.trim() || saveMutation.isPending}
              data-testid="button-confirm-save"
              className="bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saveMutation.isPending ? "Saving..." : "Save Search"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
