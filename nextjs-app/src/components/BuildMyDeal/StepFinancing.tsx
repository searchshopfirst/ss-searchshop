import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import type { StepFinancingProps } from "./types";

function formatMonthly(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function StepFinancing({ 
  formData, 
  setFormData, 
  calculations, 
  creditScoreToApr, 
  onCreditScoreChange 
}: StepFinancingProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-2">
            <Label>Loan Term</Label>
            <div className="grid grid-cols-4 gap-2">
              {[60, 120, 180, 240].map((term) => (
                <Button
                  key={term}
                  type="button"
                  variant={formData.loanTerm === term ? "default" : "outline"}
                  onClick={() => setFormData(prev => ({ ...prev, loanTerm: term }))}
                  data-testid={`button-loan-term-${term}`}
                  className="w-full"
                >
                  {term / 12} yrs
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Credit Score Range</Label>
            <Select value={formData.creditScoreRange} onValueChange={onCreditScoreChange}>
              <SelectTrigger data-testid="select-credit-score">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="excellent">Excellent (720+) - {creditScoreToApr.excellent}% APR</SelectItem>
                <SelectItem value="good">Good (680-719) - {creditScoreToApr.good}% APR</SelectItem>
                <SelectItem value="fair">Fair (640-679) - {creditScoreToApr.fair}% APR</SelectItem>
                <SelectItem value="building">Building (&lt;640) - {creditScoreToApr.building}% APR</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              This is an estimate. Final APR determined by lender.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Estimated APR</Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                step="0.1"
                value={formData.estimatedApr}
                onChange={(e) => setFormData(prev => ({ ...prev, estimatedApr: parseFloat(e.target.value) || 0 }))}
                data-testid="input-apr"
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="pt-6">
          <div className="text-center">
            <div className="text-sm text-muted-foreground mb-2">Estimated Monthly Payment</div>
            <div className="text-4xl font-bold text-primary">
              {formatMonthly(calculations.monthlyPayment)}
            </div>
            <div className="text-xs text-muted-foreground mt-2">
              For {formData.loanTerm} months at {formData.estimatedApr}% APR
            </div>
          </div>

          <div className="mt-6 pt-6 border-t space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Amount Financed</span>
              <span className="font-medium">{formatCurrency(calculations.loanAmount)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Total Interest</span>
              <span className="font-medium">{formatCurrency(calculations.totalInterest)}</span>
            </div>
            <div className="flex items-center justify-between font-semibold">
              <span>Total Cost</span>
              <span>{formatCurrency(calculations.totalPayment)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
