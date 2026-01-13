import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface ScoreDetails {
  overall_score: number;
  efficiency_score?: number;
  performance_score?: number;
  quality_score?: number;
  volume_score?: number;
  performance_tier?: string;
  object_name?: string;
}

interface ScoreDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scoreData: ScoreDetails;
}

export function ScoreDetailsModal({ open, onOpenChange, scoreData }: ScoreDetailsModalProps) {
  const {
    overall_score,
    efficiency_score,
    performance_score,
    quality_score,
    volume_score,
    performance_tier,
    object_name,
  } = scoreData;

  const getTierColor = (tier?: string) => {
    switch (tier) {
      case 'top_performer':
        return 'bg-green-500';
      case 'high_performer':
        return 'bg-blue-500';
      case 'average':
        return 'bg-yellow-500';
      case 'below_average':
        return 'bg-orange-500';
      case 'poor':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getTierLabel = (tier?: string) => {
    if (!tier) return 'Unknown';
    return tier.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-green-600 dark:text-green-400';
    if (score >= 70) return 'text-blue-600 dark:text-blue-400';
    if (score >= 50) return 'text-yellow-600 dark:text-yellow-400';
    if (score >= 30) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600 dark:text-red-400';
  };

  const scoreComponents = [
    {
      label: 'Efficiency',
      score: efficiency_score,
      weight: 35,
      description: 'Cost metrics like CPC and CPM - measures how cost-effectively the campaign reaches people',
    },
    {
      label: 'Performance',
      score: performance_score,
      weight: 35,
      description: 'Results metrics like CTR, conversion rate, and ROAS - measures how well the campaign drives actions',
    },
    {
      label: 'Quality',
      score: quality_score,
      weight: 20,
      description: 'Facebook\'s quality rankings and engagement scores - measures ad relevance and user experience',
    },
    {
      label: 'Volume',
      score: volume_score,
      weight: 10,
      description: 'Reach and impressions relative to other campaigns - measures campaign scale',
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" data-testid="modal-score-details">
        <DialogHeader>
          <DialogTitle>Performance Score Details</DialogTitle>
          <DialogDescription>
            {object_name && `for "${object_name}"`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Overall Score */}
          <div className="text-center py-6 border-b">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className={`text-5xl font-bold ${getScoreColor(overall_score)}`}>
                {overall_score}
              </div>
              <div className="text-2xl text-muted-foreground">/100</div>
            </div>
            <Badge className={getTierColor(performance_tier)} data-testid="badge-performance-tier">
              {getTierLabel(performance_tier)}
            </Badge>
          </div>

          {/* How It's Calculated */}
          <div>
            <h3 className="font-semibold mb-3">How the score is calculated</h3>
            <p className="text-sm text-muted-foreground mb-4">
              The performance score is computed using a multi-factor algorithm that compares this campaign 
              against your account averages. All metrics are normalized, so scores reflect relative performance.
            </p>
          </div>

          {/* Score Components */}
          <div className="space-y-4">
            {scoreComponents.map((component) => (
              <div key={component.label} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{component.label}</span>
                    <Badge variant="outline" className="text-xs">
                      {component.weight}% weight
                    </Badge>
                  </div>
                  {component.score !== undefined && (
                    <span className={`font-semibold ${getScoreColor(component.score)}`}>
                      {component.score}/100
                    </span>
                  )}
                </div>
                {component.score !== undefined && (
                  <Progress value={component.score} className="h-2" />
                )}
                <p className="text-xs text-muted-foreground">{component.description}</p>
              </div>
            ))}
          </div>

          {/* Additional Context */}
          <div className="bg-muted p-4 rounded-md text-sm">
            <p className="text-muted-foreground">
              <strong>Note:</strong> A score below 40 indicates significant underperformance across multiple 
              dimensions compared to your other campaigns. Scores between 50-69 are average, while 85+ indicates 
              top performance.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
