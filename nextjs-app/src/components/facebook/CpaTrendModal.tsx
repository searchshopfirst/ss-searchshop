import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format } from 'date-fns';
import { Loader2, TrendingUp } from "lucide-react";

interface CpaTrendModalProps {
  isOpen: boolean;
  onClose: () => void;
  objectType: 'campaign' | 'adset' | 'ad';
  objectId: string;
  objectName: string;
  timeWindow: '3d' | '7d' | '30d' | 'custom';
}

interface TrendDataPoint {
  date: string;
  cpa: number;
  spend: number;
  conversions: number;
}

export function CpaTrendModal({
  isOpen,
  onClose,
  objectType,
  objectId,
  objectName,
  timeWindow
}: CpaTrendModalProps) {
  const { data, isLoading } = useQuery<{ trend: TrendDataPoint[] }>({
    queryKey: ['/api/facebook/trends', objectType, objectId, 'cpa', timeWindow],
    queryFn: async () => {
      const response = await fetch(
        `/api/facebook/trends/${objectType}/${objectId}/cpa?timeWindow=${timeWindow}`
      );
      if (!response.ok) throw new Error('Failed to fetch trend data');
      return response.json();
    },
    enabled: isOpen
  });

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'MMM dd');
    } catch {
      return dateString;
    }
  };

  const formatCurrency = (value: number) => {
    return `$${value.toFixed(2)}`;
  };

  const chartData = data?.trend.map(point => ({
    ...point,
    displayDate: formatDate(point.date),
    displayCpa: point.cpa
  })) || [];

  const avgCpa = chartData.length > 0
    ? chartData.reduce((sum, point) => sum + point.cpa, 0) / chartData.length
    : 0;

  const timeWindowLabel = timeWindow === '3d' ? 'Last 3 Days' : timeWindow === '7d' ? 'Last 7 Days' : 'Last 30 Days';

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-cpa-trend">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-600" />
            Cost Per Conversion Trend
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {objectName} • {timeWindowLabel}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : chartData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <TrendingUp className="h-12 w-12 mb-2 opacity-20" />
              <p>No trend data available for this time period</p>
            </div>
          ) : (
            <>
              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gradient-to-r from-emerald-50 to-blue-50 dark:from-emerald-950/30 dark:to-blue-950/30 rounded-lg p-4">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                    Average CPA
                  </p>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(avgCpa)}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                    Total Spend
                  </p>
                  <p className="text-2xl font-bold">
                    {formatCurrency(chartData.reduce((sum, point) => sum + point.spend, 0))}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                    Total Conversions
                  </p>
                  <p className="text-2xl font-bold">
                    {chartData.reduce((sum, point) => sum + point.conversions, 0).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Chart */}
              <div className="bg-card rounded-lg p-4 border">
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="displayDate" 
                      className="text-xs"
                      tick={{ fill: 'currentColor' }}
                    />
                    <YAxis 
                      className="text-xs"
                      tick={{ fill: 'currentColor' }}
                      tickFormatter={formatCurrency}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--background))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }}
                      formatter={(value: number, name: string) => {
                        if (name === 'displayCpa') return [formatCurrency(value), 'Cost Per Conversion'];
                        return [value, name];
                      }}
                      labelFormatter={(label) => `Date: ${label}`}
                    />
                    <Legend 
                      formatter={(value) => value === 'displayCpa' ? 'Cost Per Conversion' : value}
                    />
                    <Line
                      type="monotone"
                      dataKey="displayCpa"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                      activeDot={{ r: 6 }}
                      name="Cost Per Conversion"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Data Table */}
              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-3 font-medium">Date</th>
                        <th className="text-right p-3 font-medium">CPA</th>
                        <th className="text-right p-3 font-medium">Spend</th>
                        <th className="text-right p-3 font-medium">Conversions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {chartData.map((point, index) => (
                        <tr key={index} className="hover-elevate">
                          <td className="p-3">{point.displayDate}</td>
                          <td className="p-3 text-right font-medium text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(point.cpa)}
                          </td>
                          <td className="p-3 text-right">{formatCurrency(point.spend)}</td>
                          <td className="p-3 text-right">{point.conversions.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
