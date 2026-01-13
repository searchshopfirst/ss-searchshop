import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { getQuestionnaire, shouldShowQuestion, type QuestionConfig } from "@shared/vehiscore-questionnaire";
import { type ShopType, SHOP_TYPE_OPTIONS } from "@shared/vehiscore-config";
import { ArrowLeft, ArrowRight, Loader2, ChevronDown, ChevronUp, X } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import EngagingLoader from "@/components/EngagingLoader";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { AdZone } from "@/components/AdZone";
import Footer from "@/components/Footer";

// Helper to determine if a URL is an internal route change
const isInternalRouteChange = (url: string) => {
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const targetUrl = new URL(url, origin);
    return targetUrl.origin === origin;
  } catch (e) {
    return false;
  }
};

export default function VehiscoreQuiz() {
  const searchParams = new URLSearchParams(useSearch());
  const initialShopType = searchParams.get("shopType") as ShopType | null;
  const zipCode = searchParams.get("zipCode") || "";
  const distance = searchParams.get("distance") || "999999"; // Default to Nationwide
  const editQuestion = searchParams.get("editQuestion"); // Question ID to edit
  const editSessionId = searchParams.get("sessionId"); // Session ID for loading existing answers
  
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [shopType, setShopType] = useState<ShopType | null>(initialShopType);
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [showProgressCheck, setShowProgressCheck] = useState(false);
  const [estimatedMatches, setEstimatedMatches] = useState(0);
  const [displayedCount, setDisplayedCount] = useState(0);
  const [loadedExistingAnswers, setLoadedExistingAnswers] = useState(false);
  const [progressPreferenceTests, setProgressPreferenceTests] = useState<Record<string, boolean>>({});
  const [blockingQuestionsQueue, setBlockingQuestionsQueue] = useState<number[]>([]);
  const [isInGuidedAdjustment, setIsInGuidedAdjustment] = useState(false);
  
  // If no shopType, we're on the vehicle type selection screen
  const showVehicleTypeSelection = !shopType;
  
  const questionnaire = shopType ? getQuestionnaire(shopType) : [];
  const visibleQuestions = questionnaire.filter(q => shouldShowQuestion(q, answers));
  const currentQuestion = visibleQuestions[currentStep];
  const progress = showVehicleTypeSelection ? 0 : ((currentStep + 1) / visibleQuestions.length) * 100;

  // Scroll to top when changing questions or showing progress check
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentStep, showProgressCheck]);

  // Animate the count up when showing progress check
  useEffect(() => {
    if (showProgressCheck) {
      if (estimatedMatches === 0) {
        // Immediately show 0 for zero matches
        setDisplayedCount(0);
      } else {
        // Animate count up for positive matches
        setDisplayedCount(0);
        const duration = 2000; // 2 seconds
        const steps = 60;
        const increment = estimatedMatches / steps;
        let current = 0;
        
        const timer = setInterval(() => {
          current += increment;
          if (current >= estimatedMatches) {
            setDisplayedCount(estimatedMatches);
            clearInterval(timer);
          } else {
            setDisplayedCount(Math.floor(current));
          }
        }, duration / steps);
        
        return () => clearInterval(timer);
      }
    }
  }, [showProgressCheck, estimatedMatches]);

  // Load existing answers when editing a specific question
  useEffect(() => {
    if (editSessionId && editQuestion && !loadedExistingAnswers) {
      const loadAnswers = async () => {
        try {
          const res = await fetch(`/api/vehiscore/results/${editSessionId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.answers) {
              setAnswers(data.answers);
              setShopType(data.shopType);
              setLoadedExistingAnswers(true);
              
              // Find the question index to jump to
              const questionnaire = getQuestionnaire(data.shopType);
              const visibleQuestions = questionnaire.filter(q => shouldShowQuestion(q, data.answers));
              const questionIndex = visibleQuestions.findIndex(q => q.id === editQuestion);
              if (questionIndex >= 0) {
                setCurrentStep(questionIndex);
              }
            }
          }
        } catch (error) {
          console.error("Failed to load existing answers:", error);
        }
      };
      loadAnswers();
    }
  }, [editSessionId, editQuestion, loadedExistingAnswers]);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    
    // Prevention for accidental refreshes or back navigation
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (currentStep > 0 || Object.keys(answers).length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      document.body.style.background = '';
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [currentStep, answers]);

  const submitQuizMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/vehiscore/submit-quiz", data);
      return await res.json();
    },
    onSuccess: (data: any) => {
      setLocation(`/vehiscore/results?sessionId=${data.sessionId}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit quiz. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAnswer = (value: any) => {
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: value,
    }));
  };

  // Determine if we should show a progress check page
  const shouldShowProgressCheck = (nextStep: number) => {
    const totalQuestions = visibleQuestions.length;
    const checkpoints = [
      Math.floor(totalQuestions * 0.33),  // 33%
      Math.floor(totalQuestions * 0.66),  // 66%
    ];
    return checkpoints.includes(nextStep);
  };

  // Get accurate match count from backend
  const getAccurateMatchCount = async () => {
    try {
      const res = await fetch(`/api/vehiscore/progress-count`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopType,
          zipCode,
          distance,
          answers,
          questions: visibleQuestions,
        })
      });
      const data = await res.json();
      
      // Store preference tests if count is 0
      if (data.preferenceTests) {
        setProgressPreferenceTests(data.preferenceTests);
      }
      
      return data.count || 0;
    } catch (error) {
      console.error("Failed to get match count:", error);
      return 0;
    }
  };

  const handleNext = async () => {
    if (currentStep < visibleQuestions.length - 1) {
      const nextStep = currentStep + 1;
      
      // If in guided adjustment mode, navigate through blocking questions sequentially
      if (isInGuidedAdjustment && blockingQuestionsQueue.length > 0) {
        const nextBlockingIndex = blockingQuestionsQueue[0];
        const remainingQueue = blockingQuestionsQueue.slice(1);
        
        setBlockingQuestionsQueue(remainingQueue);
        setCurrentStep(nextBlockingIndex);
        
        // If queue is now empty, exit guided adjustment mode
        if (remainingQueue.length === 0) {
          setIsInGuidedAdjustment(false);
        }
      }
      // Check if we should show progress check (only if NOT in guided adjustment mode)
      else if (shouldShowProgressCheck(nextStep)) {
        // Get accurate count from backend
        const count = await getAccurateMatchCount();
        setEstimatedMatches(count);
        setShowProgressCheck(true);
      } else {
        setCurrentStep(nextStep);
      }
    } else {
      submitQuizMutation.mutate({
        shopType,
        zipCode,
        distance,
        answers,
        questions: visibleQuestions,
      });
    }
  };

  const handleContinueFromProgressCheck = () => {
    setShowProgressCheck(false);
    setCurrentStep(prev => prev + 1);
  };

  const handleBackFromProgressCheck = () => {
    setShowProgressCheck(false);
    
    // If we have blocking preferences, set up guided adjustment through all of them
    if (Object.keys(progressPreferenceTests).length > 0) {
      // Find which questions are blocking (either all are blocking together, or specific ones)
      const blockingKeys = Object.entries(progressPreferenceTests)
        .filter(([_, passes]) => !passes)
        .map(([key, _]) => key);
      
      // If no individual blockers, all are blocking together - use all keys
      const keysToConsider = blockingKeys.length > 0 
        ? blockingKeys 
        : Object.keys(progressPreferenceTests);
      
      // Map blocking keys to their question indices and sort by quiz order
      const blockingIndices: number[] = [];
      for (let i = 0; i < visibleQuestions.length; i++) {
        if (keysToConsider.includes(visibleQuestions[i].id)) {
          blockingIndices.push(i);
        }
      }
      
      if (blockingIndices.length > 0) {
        // Navigate to the first blocking question
        const firstIndex = blockingIndices[0];
        
        // Queue up the remaining blocking questions for sequential navigation
        const remainingIndices = blockingIndices.slice(1);
        setBlockingQuestionsQueue(remainingIndices);
        
        // Enter guided adjustment mode
        setIsInGuidedAdjustment(true);
        
        // Navigate to first blocking question
        setCurrentStep(firstIndex);
      } else {
        // No blocking questions found, just go back one step
        setCurrentStep(prev => Math.max(0, prev - 1));
      }
    } else {
      // No blocking info, just go back one step
      setCurrentStep(prev => Math.max(0, prev - 1));
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    } else if (currentStep === 0 && shopType) {
      // Go back to vehicle type selection
      setShopType(null);
    }
  };

  const canProceed = () => {
    if (!currentQuestion.required) return true;
    const answer = answers[currentQuestion.id];
    
    if (currentQuestion.type === "multi-select") {
      return Array.isArray(answer) && answer.length > 0;
    }
    
    if (currentQuestion.type === "budget") {
      return answer && typeof answer === 'object' && 'min' in answer && 'max' in answer;
    }
    
    return answer !== undefined && answer !== null && answer !== "";
  };

  // Format answer for display in preferences section
  const formatAnswerForDisplay = (question: QuestionConfig, answer: any): string => {
    if (!answer) return '';
    
    switch (question.type) {
      case 'multiple-choice':
        const option = question.options?.find(opt => opt.value === answer);
        return option?.label || answer;
      
      case 'multi-select':
        if (Array.isArray(answer)) {
          return answer
            .map(val => question.options?.find(opt => opt.value === val)?.label || val)
            .join(', ');
        }
        return '';
      
      case 'budget':
        if (typeof answer === 'object' && 'min' in answer && 'max' in answer) {
          const formatValue = (val: number) => {
            if (question.unit === '$') return `$${val.toLocaleString()}`;
            if (question.unit === 'year') return `${val}`;
            return `${val.toLocaleString()} ${question.unit}`;
          };
          return `${formatValue(answer.min)} - ${formatValue(answer.max)}`;
        }
        return '';
      
      case 'range':
        if (question.unit === '$') return `$${answer.toLocaleString()}`;
        if (question.unit === 'year') return `${answer}`;
        return `${answer.toLocaleString()} ${question.unit}`;
      
      case 'yes-no':
        return answer === 'yes' ? 'Yes' : answer === 'no' ? 'No' : answer;
      
      case 'text':
        return answer;
      
      default:
        return String(answer);
    }
  };

  const renderQuestion = () => {
    const answer = answers[currentQuestion.id];

    switch (currentQuestion.type) {
      case "multiple-choice":
        return (
          <div className="grid grid-cols-1 gap-3">
            {currentQuestion.options?.map((option) => (
              <Button
                key={option.value}
                variant={answer === option.value ? "default" : "outline"}
                className="h-auto py-4 px-6 text-left justify-start whitespace-normal"
                onClick={() => handleAnswer(option.value)}
                data-testid={`button-${option.value}`}
              >
                {option.label}
              </Button>
            ))}
          </div>
        );

      case "multi-select":
        const selectedValues = (answer as string[]) || [];
        return (
          <div className="grid grid-cols-1 gap-3">
            {currentQuestion.options?.map((option) => {
              const isSelected = selectedValues.includes(option.value);
              return (
                <Button
                  key={option.value}
                  variant={isSelected ? "default" : "outline"}
                  className="h-auto py-4 px-6 text-left justify-start whitespace-normal"
                  onClick={() => {
                    if (isSelected) {
                      handleAnswer(selectedValues.filter(v => v !== option.value));
                    } else {
                      handleAnswer([...selectedValues, option.value]);
                    }
                  }}
                  data-testid={`button-${option.value}`}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>
        );

      case "range":
        const rangeValue = answer || currentQuestion.min || 0;
        
        // Format display value with proper unit spacing
        const formatRangeValue = (value: number) => {
          if (currentQuestion.unit === '$') {
            return `${currentQuestion.unit}${value.toLocaleString()}`;
          }
          // Don't use comma formatting for years (e.g., "2024" not "2,024")
          if (currentQuestion.unit === 'year') {
            return `${value}`;
          }
          return `${value.toLocaleString()} ${currentQuestion.unit}`;
        };
        
        return (
          <div className="space-y-4">
            <div className="text-center">
              <span className="text-2xl font-bold text-primary">
                {formatRangeValue(rangeValue)}
              </span>
            </div>
            <Slider
              min={currentQuestion.min}
              max={currentQuestion.max}
              step={currentQuestion.step}
              value={[rangeValue]}
              onValueChange={([value]) => handleAnswer(value)}
              data-testid="slider-range"
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{formatRangeValue(currentQuestion.min || 0)}</span>
              <span>{formatRangeValue(currentQuestion.max || 0)}</span>
            </div>
          </div>
        );

      case "budget":
        const budgetAnswer = answer as { min: number; max: number } | undefined;
        // Set reasonable defaults: 25% and 75% of range if no answer exists
        const qMin = currentQuestion.min || 0;
        const qMax = currentQuestion.max || 100000;
        const defaultMin = qMin + Math.floor((qMax - qMin) * 0.25);
        const defaultMax = qMin + Math.floor((qMax - qMin) * 0.75);
        const budgetMin = budgetAnswer?.min ?? defaultMin;
        const budgetMax = budgetAnswer?.max ?? defaultMax;
        
        // Format display value with proper unit spacing
        const formatValue = (value: number) => {
          if (currentQuestion.unit === '$') {
            return `${currentQuestion.unit}${value.toLocaleString()}`;
          }
          // Don't use comma formatting for years (e.g., "2024" not "2,024")
          if (currentQuestion.unit === 'year') {
            return `${value} ${currentQuestion.unit}`;
          }
          return `${value.toLocaleString()} ${currentQuestion.unit}`;
        };
        
        return (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <div className="flex items-center justify-center gap-4">
                <div className="text-center">
                  <div className="text-sm text-muted-foreground mb-1">Minimum</div>
                  <span className="text-2xl font-bold text-primary">
                    {formatValue(budgetMin)}
                  </span>
                </div>
                <div className="text-muted-foreground">—</div>
                <div className="text-center">
                  <div className="text-sm text-muted-foreground mb-1">Maximum</div>
                  <span className="text-2xl font-bold text-primary">
                    {formatValue(budgetMax)}
                  </span>
                </div>
              </div>
            </div>
            <Slider
              min={currentQuestion.min}
              max={currentQuestion.max}
              step={currentQuestion.step}
              value={[budgetMin, budgetMax]}
              onValueChange={([min, max]) => handleAnswer({ min, max })}
              data-testid="slider-budget"
              className="py-4"
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{formatValue(currentQuestion.min || 0)}</span>
              <span>{formatValue(currentQuestion.max || 0)}</span>
            </div>
          </div>
        );

      case "yes-no":
        return (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant={answer === "yes" ? "default" : "outline"}
              className="h-auto py-6 text-lg font-medium"
              onClick={() => handleAnswer("yes")}
              data-testid="button-yes"
            >
              Yes
            </Button>
            <Button
              variant={answer === "no" ? "default" : "outline"}
              className="h-auto py-6 text-lg font-medium"
              onClick={() => handleAnswer("no")}
              data-testid="button-no"
            >
              No
            </Button>
          </div>
        );

      case "text":
        return (
          <Input
            value={answer || ""}
            onChange={(e) => handleAnswer(e.target.value)}
            placeholder={currentQuestion.placeholder}
            data-testid="input-text"
          />
        );

      default:
        return null;
    }
  };

  if (!shopType) {
    // Vehicle Type Selection Screen
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <HeroAdSection>
          <AdZone zoneKey="vehiscore-top-banner" className="w-full max-w-7xl" />
        </HeroAdSection>
        <main className="flex-1 py-6 px-4">
          <div className="max-w-3xl mx-auto">
            <Card>
              <CardHeader>
                <CardDescription className="text-primary font-medium mb-1">
                  Getting Started
                </CardDescription>
                <CardTitle className="text-2xl">Vehicle of interest?</CardTitle>
              </CardHeader>
              
              <CardContent className="space-y-3">
                {SHOP_TYPE_OPTIONS.map((shop) => (
                  <Button
                    key={shop.value}
                    variant="outline"
                    className="w-full h-auto py-3 px-6 text-left justify-start"
                    onClick={() => setShopType(shop.value)}
                    data-testid={`button-vehicle-type-${shop.value}`}
                  >
                    <shop.icon className="w-5 h-5 mr-4" />
                    <span className="text-base font-medium">{shop.label}</span>
                  </Button>
                ))}
              </CardContent>
            </Card>

            <div className="mt-6">
              <Button
                variant="outline"
                onClick={() => setLocation('/vehiscore')}
                className="gap-2"
                data-testid="button-back"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Start
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!currentQuestion) {
    return <div>Loading...</div>;
  }

  // Show engaging loader when submitting quiz
  if (submitQuizMutation.isPending) {
    return (
      <>
        <EngagingLoader
          messages={[
            "Understanding your preferences...",
            "Analyzing 1,500+ vehicles in our inventory...",
            "Scoring each vehicle against your criteria...",
            "Calculating compatibility scores...",
            "Ranking the best matches for you...",
            "Finding your perfect matches...",
            "Preparing personalized recommendations...",
          ]}
          interval={2000}
          fullScreen={true}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <HeroAdSection>
        <AdZone zoneKey="vehiscore-top-banner" className="w-full max-w-7xl" />
      </HeroAdSection>
      <main className="flex-1 py-6 px-4">
        <div className="max-w-3xl mx-auto">
          {showProgressCheck ? (
            // Progress Check Page
            <Card className="text-center py-12 px-6" data-testid="card-progress-check">
              {estimatedMatches === 0 ? (
                // Zero matches - show warning and let them adjust
                <div className="space-y-6">
                  <div className="text-6xl">⚠️</div>
                  <h2 className="text-3xl md:text-4xl font-bold text-amber-600 dark:text-amber-400">
                    No Matches Yet
                  </h2>
                  
                  <div className="py-6">
                    <div className="bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-100 rounded-lg py-6 px-6 inline-block min-w-[280px]">
                      <div className="text-5xl md:text-6xl font-bold tabular-nums" data-testid="text-vehicle-count">
                        0 Vehicles
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-lg text-muted-foreground max-w-md mx-auto">
                    Based on your current answers, we don't have any vehicles that match. Here's why:
                  </p>
                  
                  {/* Show which preferences are blocking */}
                  {Object.keys(progressPreferenceTests).length > 0 && (() => {
                    const blockingPrefs = Object.entries(progressPreferenceTests)
                      .filter(([_, passes]) => !passes);
                    const allPrefs = Object.entries(progressPreferenceTests);
                    
                    // If some are individually blocking, show those
                    // If none are individually blocking (all true), show all with different message
                    const prefsToShow = blockingPrefs.length > 0 ? blockingPrefs : allPrefs;
                    const isComboBlocking = blockingPrefs.length === 0;
                    
                    return (
                      <div className="bg-muted/50 rounded-lg p-4 max-w-md mx-auto text-left">
                        <h3 className="text-sm font-semibold mb-2">
                          {isComboBlocking ? 'Your preferences are too restrictive together:' : 'Blocking Preferences:'}
                        </h3>
                        <ul className="space-y-1.5 text-sm">
                          {prefsToShow.map(([key, _]) => {
                            const question = visibleQuestions.find(q => q.id === key);
                            const label = question?.text.replace(/\?$/, '') || key;
                            const answer = answers[key];
                            const displayValue = question ? formatAnswerForDisplay(question, answer) : String(answer);
                            
                            return (
                              <li key={key} className="flex items-start gap-2">
                                <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                                <span>
                                  <strong>{label}:</strong> {displayValue}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                        {isComboBlocking && (
                          <p className="text-xs text-muted-foreground mt-2 italic">
                            Try relaxing one or more of these criteria
                          </p>
                        )}
                      </div>
                    );
                  })()}
                  
                  <div className="flex flex-col gap-3 mt-6">
                    <Button
                      size="lg"
                      onClick={handleBackFromProgressCheck}
                      variant="outline"
                      data-testid="button-go-back"
                    >
                      <ArrowLeft className="mr-2 w-5 h-5" />
                      Go Back & Adjust Answers
                    </Button>
                  </div>
                  
                  <p className="text-xs text-muted-foreground mt-8">
                    💡 Tip: Try expanding your budget, year range, or removing brand preferences
                  </p>
                </div>
              ) : (
                // Has matches - show positive progress
                <div className="space-y-6">
                  <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                    The World is Your Oyster!
                  </h2>
                  
                  <div className="py-6 flex justify-center">
                    <div className="bg-primary text-primary-foreground rounded-lg py-6 px-6 w-full max-w-[340px]">
                      <div className="text-5xl md:text-6xl font-bold tabular-nums text-center" data-testid="text-vehicle-count">
                        {displayedCount.toLocaleString()} Vehicles
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-xl font-semibold">
                    {displayedCount.toLocaleString()} vehicles match your criteria so far
                  </p>
                  
                  <div className="flex flex-col gap-3 mt-6">
                    <Button
                      size="lg"
                      onClick={handleContinueFromProgressCheck}
                      className="bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate"
                      data-testid="button-continue-quiz"
                    >
                      Let's Refine More
                      <ArrowRight className="ml-2 w-5 h-5" />
                    </Button>
                    
                    <Button
                      size="lg"
                      onClick={handleBackFromProgressCheck}
                      variant="outline"
                      data-testid="button-go-back-progress"
                    >
                      <ArrowLeft className="mr-2 w-5 h-5" />
                      Go Back
                    </Button>
                  </div>
                  
                  <p className="text-sm text-muted-foreground mt-8 flex items-center justify-center gap-2">
                    <span className="text-lg">🎯</span>
                    Keep going! More answers = better AI recommendations
                  </p>
                </div>
              )}
            </Card>
          ) : (
            // Regular Quiz Question Page
            <>
              {/* Preferences Summary */}
              <Card className="mb-6">
                <Collapsible open={preferencesOpen} onOpenChange={setPreferencesOpen}>
                  <CollapsibleTrigger className="w-full" data-testid="button-toggle-preferences">
                    <div className="flex items-center justify-between p-4 hover-elevate">
                      <h3 className="text-sm font-medium">Your Preferences</h3>
                      {preferencesOpen ? (
                        <ChevronUp className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="px-4 pb-4 pt-2">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary" data-testid="badge-zipcode">
                          ZIP Code: {zipCode || "Not set"}
                        </Badge>
                        <Badge variant="secondary" data-testid="badge-distance">
                          Distance: {distance} mi
                        </Badge>
                        {shopType && (
                          <Badge variant="secondary" data-testid="badge-shop-type">
                            Shop: {shopType.toUpperCase()}
                          </Badge>
                        )}
                        
                        {/* Display all previous answers */}
                        {visibleQuestions.slice(0, currentStep).map((q) => {
                          const answer = answers[q.id];
                          if (!answer) return null;
                          
                          const formattedAnswer = formatAnswerForDisplay(q, answer);
                          if (!formattedAnswer) return null;
                          
                          return (
                            <Badge 
                              key={q.id} 
                              variant="secondary" 
                              data-testid={`badge-answer-${q.id}`}
                              className="max-w-full"
                            >
                              <span className="truncate">
                                {q.text.replace(/\?$/, '')}: {formattedAnswer}
                              </span>
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </Card>

              <div className="mb-6">
                <Progress value={progress} className="h-2" data-testid="progress-quiz" />
                <div className="flex items-center justify-between mt-2">
                  <p className="text-sm text-muted-foreground">
                    Question {currentStep + 1} of {visibleQuestions.length}
                  </p>
                  <p className="text-sm font-medium text-primary">
                    {Math.round(progress)}% Complete
                  </p>
                </div>
              </div>

          <Card>
            <CardHeader>
              {currentQuestion.section && (
                <CardDescription className="text-primary font-medium mb-1">
                  {currentQuestion.section}
                </CardDescription>
              )}
              <CardTitle className="text-2xl">{currentQuestion.text}</CardTitle>
            </CardHeader>
            
            <CardContent className="space-y-6">
              {renderQuestion()}

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={handleBack}
                  data-testid="button-back"
                >
                  <ArrowLeft className="mr-2 w-4 h-4" />
                  Back
                </Button>
                
                <Button
                  className="flex-1 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate disabled:opacity-50 disabled:cursor-not-allowed"
                  onClick={handleNext}
                  disabled={!canProceed()}
                  data-testid="button-next"
                >
                  {currentStep < visibleQuestions.length - 1 ? (
                    <>
                      Next
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </>
                  ) : (
                    "See Results"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
