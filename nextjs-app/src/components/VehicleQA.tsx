import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { HelpCircle, ChevronDown, ChevronUp, Loader2, Sparkles, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ScoutIcon } from "@/components/Scout/ScoutBadge";
import { PoweredByIQ } from "@/components/Scout/PoweredByIQ";
import { SCOUT_CONFIG } from "@/config/scout";

interface Question {
  questionKey: string;
  question: string;
  priority: number;
}

interface QuestionsResponse {
  vehicleId: string;
  vertical: string;
  questions: Question[];
}

interface AnswerResponse {
  vehicleId: string;
  questionKey: string;
  question: string;
  answer: string;
  cached: boolean;
  viewCount?: number;
}

interface CustomAnswerResponse {
  vehicleId: string;
  question: string;
  answer: string;
  cached: boolean;
  fallback?: boolean;
}

interface VehicleQAProps {
  vehicleId: string;
  className?: string;
}

function QuestionItem({ 
  vehicleId, 
  question 
}: { 
  vehicleId: string; 
  question: Question;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const { data: answerData, isLoading, isFetching, refetch } = useQuery<AnswerResponse>({
    queryKey: ['/api/vehicles', vehicleId, 'questions', question.questionKey],
    enabled: isExpanded,
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
  });

  const handleClick = () => {
    if (!isExpanded) {
      setIsExpanded(true);
      if (!answerData) {
        refetch();
      }
    } else {
      setIsExpanded(false);
    }
  };

  return (
    <div 
      className={cn(
        "border rounded-lg transition-all duration-200",
        isExpanded ? "bg-muted/30 border-primary/20" : "bg-background hover-elevate cursor-pointer"
      )}
      data-testid={`question-item-${question.questionKey}`}
    >
      <button
        onClick={handleClick}
        className="w-full flex items-center justify-between p-4 text-left gap-3"
        data-testid={`button-question-${question.questionKey}`}
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <HelpCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
          <span className="text-sm font-medium leading-snug">{question.question}</span>
        </div>
        <div className="flex-shrink-0">
          {isLoading || isFetching ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : isExpanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </button>
      
      {isExpanded && (
        <div className="px-4 pb-4">
          <div className="pl-8 border-l-2 border-primary/20 ml-2">
            {isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                <ScoutIcon size="sm" />
                <span>{SCOUT_CONFIG.name} is thinking...</span>
              </div>
            ) : answerData?.answer ? (
              <div className="space-y-2">
                <p 
                  className="text-sm text-muted-foreground leading-relaxed"
                  data-testid={`answer-${question.questionKey}`}
                >
                  {answerData.answer}
                </p>
                {!answerData.cached && (
                  <PoweredByIQ size="sm" variant="subtle" className="mt-1" />
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-2">
                Unable to generate answer. Please contact the dealer for more information.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CustomQuestionInput({ vehicleId }: { vehicleId: string }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);

  const askMutation = useMutation({
    mutationFn: async (userQuestion: string) => {
      const response = await fetch(`/api/vehicles/${vehicleId}/questions/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: userQuestion }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to get answer');
      }
      return response.json() as Promise<CustomAnswerResponse>;
    },
    onSuccess: (data) => {
      setAnswer(data.answer);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim().length >= 5) {
      askMutation.mutate(question.trim());
    }
  };

  const handleNewQuestion = () => {
    setQuestion("");
    setAnswer(null);
    askMutation.reset();
  };

  return (
    <div className="mt-4 pt-4 border-t">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-4 w-4 text-amber-500" />
        <span className="text-sm font-medium">Ask {SCOUT_CONFIG.name} Your Own Question</span>
      </div>
      
      {!answer ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="What would you like to know about this vehicle?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={askMutation.isPending}
              className="flex-1"
              data-testid="input-custom-question"
            />
            <Button 
              type="submit" 
              size="icon"
              disabled={question.trim().length < 5 || askMutation.isPending}
              data-testid="button-ask-question"
            >
              {askMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          {askMutation.isError && (
            <p className="text-sm text-destructive">
              {askMutation.error?.message || 'Something went wrong. Please try again.'}
            </p>
          )}
        </form>
      ) : (
        <div className="space-y-3">
          <div className="bg-muted/30 border border-primary/20 rounded-lg p-4">
            <div className="flex items-start gap-3 mb-3">
              <HelpCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <span className="text-sm font-medium">{question}</span>
            </div>
            <div className="pl-8 border-l-2 border-amber-300 dark:border-amber-700 ml-2">
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="custom-answer">
                {answer}
              </p>
              <PoweredByIQ size="sm" variant="subtle" className="mt-2" />
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleNewQuestion}
            className="w-full"
            data-testid="button-ask-another"
          >
            Ask Another Question
          </Button>
        </div>
      )}
    </div>
  );
}

export function VehicleQA({ vehicleId, className }: VehicleQAProps) {
  const { data, isLoading } = useQuery<QuestionsResponse>({
    queryKey: ['/api/vehicles', vehicleId, 'questions'],
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60,
  });

  if (isLoading) {
    return (
      <Card className={cn("", className)} data-testid="card-vehicle-qa-loading">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <ScoutIcon size="md" />
            {SCOUT_CONFIG.headings.take}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-muted/50 rounded-lg animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("", className)} data-testid="card-vehicle-qa">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <ScoutIcon size="md" />
          {SCOUT_CONFIG.headings.take}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Get answers about this vehicle or ask {SCOUT_CONFIG.name} your own question
        </p>
      </CardHeader>
      <CardContent>
        {data?.questions && data.questions.length > 0 && (
          <div className="space-y-3">
            {data.questions.map((question) => (
              <QuestionItem
                key={question.questionKey}
                vehicleId={vehicleId}
                question={question}
              />
            ))}
          </div>
        )}
        <CustomQuestionInput vehicleId={vehicleId} />
      </CardContent>
    </Card>
  );
}

export default VehicleQA;
