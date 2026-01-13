import { Loader2 } from "lucide-react";

export default function VerticalLoading() {
  return (
    <div className="flex items-center justify-center min-h-[400px]" data-testid="loading-vertical">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground">Loading...</p>
      </div>
    </div>
  );
}
