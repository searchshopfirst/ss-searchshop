import { Card, CardContent } from "@/components/ui/card";

export default function AdCard() {
  return (
    <Card className="overflow-hidden flex flex-col h-full bg-muted/20" style={{ minHeight: '280px', contain: 'layout' }} data-testid="card-advertisement">
      <CardContent className="p-6 flex-1 flex flex-col items-center justify-center text-center">
        <div className="space-y-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            Sponsored
          </div>
          <div className="text-xl font-bold">
            Your Ad Here
          </div>
          <div className="text-sm text-muted-foreground max-w-xs">
            Premium advertising space to reach RV shoppers actively searching for their next vehicle.
          </div>
          <div className="pt-4">
            <a 
              href="#" 
              className="text-sm text-primary hover:underline font-medium"
              data-testid="link-advertise"
            >
              Learn More →
            </a>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
