import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import type { StepWithCalculationsProps } from "./types";

function formatMonthly(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function StepAddons({ formData, setFormData, calculations }: StepWithCalculationsProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Protect your investment with optional coverage plans
      </p>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <Checkbox
              id="extendedWarranty"
              checked={formData.extendedWarranty}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, extendedWarranty: checked as boolean }))}
              data-testid="checkbox-extended-warranty"
            />
            <div className="flex-1 space-y-3">
              <div>
                <Label htmlFor="extendedWarranty" className="text-base font-semibold cursor-pointer">
                  Extended Warranty
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Comprehensive coverage beyond manufacturer warranty
                </p>
              </div>
              {formData.extendedWarranty && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label className="text-sm">Monthly Cost</Label>
                    <Input
                      type="number"
                      placeholder="e.g., 49"
                      value={formData.warrantyMonthlyAmount || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, warrantyMonthlyAmount: parseFloat(e.target.value) || null }))}
                      data-testid="input-warranty-monthly"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Coverage Term (months)</Label>
                    <Input
                      type="number"
                      placeholder="e.g., 60"
                      value={formData.warrantyTermMonths || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, warrantyTermMonths: parseInt(e.target.value) || null }))}
                      data-testid="input-warranty-term"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <Checkbox
              id="gapInsurance"
              checked={formData.gapInsurance}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, gapInsurance: checked as boolean }))}
              data-testid="checkbox-gap-insurance"
            />
            <div className="flex-1 space-y-3">
              <div>
                <Label htmlFor="gapInsurance" className="text-base font-semibold cursor-pointer">
                  GAP Insurance
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Covers the difference between loan balance and vehicle value
                </p>
              </div>
              {formData.gapInsurance && (
                <div className="space-y-2">
                  <Label className="text-sm">Monthly Cost</Label>
                  <Input
                    type="number"
                    placeholder="e.g., 15"
                    value={formData.gapMonthlyAmount || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, gapMonthlyAmount: parseFloat(e.target.value) || null }))}
                    data-testid="input-gap-monthly"
                  />
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <Checkbox
              id="maintenancePlan"
              checked={formData.maintenancePlan}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, maintenancePlan: checked as boolean }))}
              data-testid="checkbox-maintenance-plan"
            />
            <div className="flex-1 space-y-3">
              <div>
                <Label htmlFor="maintenancePlan" className="text-base font-semibold cursor-pointer">
                  Maintenance Plan
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Scheduled maintenance and service coverage
                </p>
              </div>
              {formData.maintenancePlan && (
                <div className="space-y-2">
                  <Label className="text-sm">Monthly Cost</Label>
                  <Input
                    type="number"
                    placeholder="e.g., 25"
                    value={formData.maintenanceMonthlyAmount || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, maintenanceMonthlyAmount: parseFloat(e.target.value) || null }))}
                    data-testid="input-maintenance-monthly"
                  />
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {(formData.extendedWarranty || formData.gapInsurance || formData.maintenancePlan) && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Updated Monthly Payment</span>
              <span className="text-2xl font-bold text-primary">
                {formatMonthly(calculations.totalWithAddons)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
