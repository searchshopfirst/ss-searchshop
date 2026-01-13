import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield } from "lucide-react";
import { getBestFrontExteriorImage } from "@/lib/image-utils";
import { formatCurrency } from "@/lib/utils";
import type { StepReviewProps } from "./types";

function formatMonthly(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function StepReview({ formData, setFormData, vehicle, calculations, user }: StepReviewProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-24 h-20 flex-shrink-0 rounded-lg overflow-hidden bg-muted">
              {vehicle.imageUrls && vehicle.imageUrls.length > 0 && (
                <img 
                  src={getBestFrontExteriorImage(vehicle.imageUrls)} 
                  alt={vehicle.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="flex-1">
              <h3 className="font-semibold">{vehicle.year} {vehicle.make} {vehicle.model}</h3>
              <p className="text-sm text-muted-foreground">{vehicle.floorplan}</p>
            </div>
          </div>

          <div className="space-y-2 pt-4 border-t">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Vehicle Price</span>
              <span className="font-medium">{formatCurrency(formData.vehiclePrice)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Down Payment</span>
              <span className="font-medium">{formatCurrency(formData.downPayment)}</span>
            </div>
            {formData.hasTradeIn && formData.tradeInEstimatedValue && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Trade-In ({formData.tradeInYear} {formData.tradeInMake} {formData.tradeInModel})
                </span>
                <span className="font-medium text-green-600">-{formatCurrency(formData.tradeInEstimatedValue)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm pt-2 border-t">
              <span className="text-muted-foreground">Amount Financed</span>
              <span className="font-semibold">{formatCurrency(calculations.loanAmount)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="pt-6">
          <div className="text-center mb-6">
            <div className="text-sm text-muted-foreground mb-2">Your Monthly Payment</div>
            <div className="text-5xl font-bold text-primary">
              {formatMonthly(calculations.totalWithAddons)}
            </div>
            <div className="text-xs text-muted-foreground mt-2">
              {formData.loanTerm} months @ {formData.estimatedApr}% APR
            </div>
          </div>

          <div className="space-y-2 text-sm">
            {formData.extendedWarranty && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Shield className="w-3 h-3" />
                  Extended Warranty
                </span>
                <span>{formatCurrency(formData.warrantyMonthlyAmount)}/mo</span>
              </div>
            )}
            {formData.gapInsurance && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Shield className="w-3 h-3" />
                  GAP Insurance
                </span>
                <span>{formatCurrency(formData.gapMonthlyAmount)}/mo</span>
              </div>
            )}
            {formData.maintenancePlan && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Shield className="w-3 h-3" />
                  Maintenance Plan
                </span>
                <span>{formatCurrency(formData.maintenanceMonthlyAmount)}/mo</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 space-y-3">
          <h4 className="font-semibold text-sm">Due at Signing</h4>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Down Payment</span>
              <span>{formatCurrency(formData.downPayment)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Est. Taxes & Fees</span>
              <span>{formatCurrency(calculations.estimatedTaxes + calculations.estimatedFees)}</span>
            </div>
            <div className="flex items-center justify-between font-semibold pt-2 border-t">
              <span>Total Due at Signing</span>
              <span className="text-lg">{formatCurrency(calculations.totalDueAtSigning)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {!user && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <h4 className="font-semibold">Contact Information</h4>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  placeholder="Your name"
                  value={formData.customerName}
                  onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value }))}
                  data-testid="input-customer-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="your@email.com"
                  value={formData.customerEmail}
                  onChange={(e) => setFormData(prev => ({ ...prev, customerEmail: e.target.value }))}
                  data-testid="input-customer-email"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  type="tel"
                  placeholder="(555) 123-4567"
                  value={formData.customerPhone}
                  onChange={(e) => setFormData(prev => ({ ...prev, customerPhone: e.target.value }))}
                  data-testid="input-customer-phone"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="bg-muted/20 p-4 rounded-lg">
        <p className="text-xs text-center text-muted-foreground">
          By submitting this deal, you authorize the dealer to contact you regarding this vehicle and financing options. 
          This is not a credit application and does not affect your credit score.
        </p>
      </div>
    </div>
  );
}
