"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, RefreshCw, LayoutDashboard } from "lucide-react";
import Link from "next/link";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin panel error:", error);
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-[400px] p-4" data-testid="error-boundary-admin">
      <Card className="max-w-md w-full">
        <CardContent className="pt-6 text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Admin Panel Error</h2>
          <p className="text-muted-foreground mb-6">
            An error occurred in the admin panel. Please try again.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button onClick={reset} variant="default" data-testid="button-retry">
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
            <Link href="/admin">
              <Button variant="outline" data-testid="button-admin-home">
                <LayoutDashboard className="h-4 w-4 mr-2" />
                Admin Home
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
