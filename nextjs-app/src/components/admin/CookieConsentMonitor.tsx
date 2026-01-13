"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Cookie, CheckCircle, XCircle, TrendingUp, Calendar } from "lucide-react";

interface ConsentStats {
  total: number;
  last30Days: number;
  byType: Record<string, number>;
}

export function CookieConsentMonitor() {
  const { data, isLoading } = useQuery<{ stats: ConsentStats }>({
    queryKey: ["/api/cookie-consent"],
  });

  const stats = data?.stats;
  const accepted = stats?.byType?.accepted || 0;
  const declined = stats?.byType?.declined || 0;
  const total = stats?.total || 0;
  const acceptRate = total > 0 ? ((accepted / total) * 100).toFixed(1) : "0";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Cookie Consent Tracking</h2>
        <p className="text-muted-foreground">
          Monitor visitor cookie consent choices
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse">
                  <div className="h-4 bg-muted rounded w-1/2 mb-2"></div>
                  <div className="h-8 bg-muted rounded w-3/4"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
              <CardTitle className="text-sm font-medium">Total Consents</CardTitle>
              <Cookie className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{total.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                All time consent records
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
              <CardTitle className="text-sm font-medium">Accepted</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{accepted.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {acceptRate}% acceptance rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
              <CardTitle className="text-sm font-medium">Declined</CardTitle>
              <XCircle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{declined.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {total > 0 ? ((declined / total) * 100).toFixed(1) : "0"}% decline rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
              <CardTitle className="text-sm font-medium">Last 30 Days</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{(stats?.last30Days || 0).toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                Recent consent activity
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>About Cookie Consent</CardTitle>
          <CardDescription>How cookie consent tracking works</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            When visitors first arrive on the site, they see a cookie consent banner at the bottom of the page.
            They can choose to Accept or Decline cookies.
          </p>
          <p>
            Their choice is saved both locally in their browser (so they don't see the banner again) and in the database for analytics.
            Consent expires after 1 year, at which point visitors will see the banner again.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
