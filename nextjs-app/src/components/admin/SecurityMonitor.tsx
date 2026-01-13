import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Shield, ShieldAlert, Lock, Ban, RefreshCw } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

export function SecurityMonitor() {
  const [timeRange, setTimeRange] = useState<'hour' | 'day' | 'week' | 'month'>('day');
  const { toast } = useToast();
  
  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/security-metrics", { timeRange }],
    refetchInterval: 30000,
  });

  const clearRateLimitsMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/admin/rate-limit/clear", {
        method: "POST",
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error("Failed to clear rate limits");
      }
      
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Rate Limits Cleared",
        description: data.message || "All rate limit blocks have been cleared",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/security-metrics"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to clear rate limits",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const getThreatLevelColor = (level: string) => {
    switch (level) {
      case 'critical': return 'text-red-600 bg-red-500/10 border-red-500/30';
      case 'high': return 'text-orange-600 bg-orange-500/10 border-orange-500/30';
      case 'medium': return 'text-yellow-600 bg-yellow-500/10 border-yellow-500/30';
      default: return 'text-green-600 bg-green-500/10 border-green-500/30';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    if (score >= 50) return 'text-orange-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6" data-testid="security-monitor">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Security Monitor</h3>
          <p className="text-sm text-muted-foreground">Track failed logins, rate limits, and suspicious activity</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => clearRateLimitsMutation.mutate()}
            disabled={clearRateLimitsMutation.isPending}
            data-testid="button-clear-rate-limits"
          >
            {clearRateLimitsMutation.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            Clear Rate Limits
          </Button>
          <Select value={timeRange} onValueChange={(value: any) => setTimeRange(value)}>
            <SelectTrigger className="w-40" data-testid="select-time-range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hour">Last Hour</SelectItem>
              <SelectItem value="day">Last 24 Hours</SelectItem>
              <SelectItem value="week">Last Week</SelectItem>
              <SelectItem value="month">Last Month</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Threat Level & Security Score */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className={getThreatLevelColor(data.threatLevel)}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Threat Level</CardTitle>
            <ShieldAlert className="w-5 h-5" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold uppercase">{data.threatLevel}</div>
            <p className="text-xs mt-1">Current security posture</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Security Score</CardTitle>
            <Shield className="w-5 h-5 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${getScoreColor(data.securityScore)}`}>
              {data.securityScore}/100
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {data.securityScore >= 90 ? 'Excellent' : data.securityScore >= 70 ? 'Good' : data.securityScore >= 50 ? 'Fair' : 'Poor'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Security Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-failed-logins">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Logins</CardTitle>
            <Lock className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.failedLogins.total}</div>
            <p className="text-xs text-muted-foreground">{data.failedLogins.uniqueIPs} unique IPs</p>
          </CardContent>
        </Card>

        <Card data-testid="card-rate-limits">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Rate Limit Violations</CardTitle>
            <ShieldAlert className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.rateLimitViolations.total}</div>
          </CardContent>
        </Card>

        <Card data-testid="card-suspicious">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Suspicious Patterns</CardTitle>
            <ShieldAlert className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.suspiciousPatterns.length}</div>
          </CardContent>
        </Card>

        <Card data-testid="card-blocked-ips">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Blocked IPs</CardTitle>
            <Ban className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.blockedIPs.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Failed Login Attempts */}
      {data.failedLogins.recentAttempts.length > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-orange-500" />
              <CardTitle>Recent Failed Login Attempts</CardTitle>
            </div>
            <CardDescription>IPs with multiple failed authentication attempts</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>IP Address</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                  <TableHead>Last Attempt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.failedLogins.recentAttempts.slice(0, 10).map((attempt: any, idx: number) => (
                  <TableRow key={idx} data-testid={`failed-login-${idx}`}>
                    <TableCell className="font-mono">{attempt.ip}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={attempt.attempts >= 5 ? 'destructive' : 'secondary'}>
                        {attempt.attempts}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(attempt.lastAttempt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Rate Limit Violations & Blocked IPs */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.rateLimitViolations.topOffenders.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Rate Limit Offenders</CardTitle>
              <CardDescription>IPs exceeding rate limits</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>IP Address</TableHead>
                    <TableHead className="text-right">Violations</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rateLimitViolations.topOffenders.map((offender: any, idx: number) => (
                    <TableRow key={idx} data-testid={`rate-limit-offender-${idx}`}>
                      <TableCell className="font-mono">{offender.ip}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="destructive">{offender.violations}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {data.blockedIPs.length > 0 && (
          <Card className="border-red-500/30 bg-red-500/5">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Ban className="w-5 h-5 text-red-500" />
                <CardTitle>Blocked IP Addresses</CardTitle>
              </div>
              <CardDescription>Currently blocked IPs</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Expires</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.blockedIPs.map((block: any, idx: number) => (
                    <TableRow key={idx} data-testid={`blocked-ip-${idx}`}>
                      <TableCell className="font-mono">{block.ip}</TableCell>
                      <TableCell className="text-sm">{block.reason}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {block.expiresAt ? new Date(block.expiresAt).toLocaleString() : 'Permanent'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Suspicious Patterns */}
      {data.suspiciousPatterns.length > 0 && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-500" />
              <CardTitle>Suspicious Activity Patterns</CardTitle>
            </div>
            <CardDescription>Potential security threats detected</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.suspiciousPatterns.map((pattern: any, idx: number) => (
                  <TableRow key={idx} data-testid={`suspicious-pattern-${idx}`}>
                    <TableCell className="font-medium capitalize">
                      {pattern.type.replace(/_/g, ' ')}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{pattern.description}</TableCell>
                    <TableCell>
                      <Badge variant={pattern.severity === 'critical' || pattern.severity === 'high' ? 'destructive' : 'secondary'}>
                        {pattern.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{pattern.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
