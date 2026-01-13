import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Car } from "lucide-react";
import type { StepProps } from "./types";

export function StepTradeIn({ formData, setFormData }: StepProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Checkbox
          id="hasTradeIn"
          checked={formData.hasTradeIn}
          onCheckedChange={(checked) => setFormData(prev => ({ ...prev, hasTradeIn: checked as boolean }))}
          data-testid="checkbox-has-trade-in"
        />
        <Label htmlFor="hasTradeIn" className="text-base font-semibold cursor-pointer">
          I have a trade-in
        </Label>
      </div>

      {formData.hasTradeIn && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Year</Label>
                <Input
                  type="number"
                  placeholder="2020"
                  value={formData.tradeInYear || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, tradeInYear: parseInt(e.target.value) || null }))}
                  data-testid="input-trade-in-year"
                />
              </div>
              <div className="space-y-2">
                <Label>Mileage</Label>
                <Input
                  type="number"
                  placeholder="50000"
                  value={formData.tradeInMileage || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, tradeInMileage: parseInt(e.target.value) || null }))}
                  data-testid="input-trade-in-mileage"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Make</Label>
              <Input
                placeholder="e.g., Forest River"
                value={formData.tradeInMake}
                onChange={(e) => setFormData(prev => ({ ...prev, tradeInMake: e.target.value }))}
                data-testid="input-trade-in-make"
              />
            </div>

            <div className="space-y-2">
              <Label>Model</Label>
              <Input
                placeholder="e.g., Sunseeker"
                value={formData.tradeInModel}
                onChange={(e) => setFormData(prev => ({ ...prev, tradeInModel: e.target.value }))}
                data-testid="input-trade-in-model"
              />
            </div>

            <div className="space-y-2">
              <Label>Condition</Label>
              <Select value={formData.tradeInCondition} onValueChange={(value) => setFormData(prev => ({ ...prev, tradeInCondition: value }))}>
                <SelectTrigger data-testid="select-trade-in-condition">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="excellent">Excellent</SelectItem>
                  <SelectItem value="good">Good</SelectItem>
                  <SelectItem value="fair">Fair</SelectItem>
                  <SelectItem value="poor">Poor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Estimated Value</Label>
              <Input
                type="number"
                placeholder="Enter estimated value"
                value={formData.tradeInEstimatedValue || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, tradeInEstimatedValue: parseFloat(e.target.value) || null }))}
                data-testid="input-trade-in-value"
              />
              <p className="text-xs text-muted-foreground">
                Dealer will provide an official appraisal
              </p>
            </div>

            <div className="space-y-2">
              <Label>Additional Notes (Optional)</Label>
              <Input
                placeholder="e.g., Recent upgrades, maintenance history..."
                value={formData.tradeInNotes}
                onChange={(e) => setFormData(prev => ({ ...prev, tradeInNotes: e.target.value }))}
                data-testid="input-trade-in-notes"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {!formData.hasTradeIn && (
        <div className="text-center py-12">
          <Car className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No trade-in? No problem!</p>
          <p className="text-sm text-muted-foreground mt-2">
            You can add one later or skip this step
          </p>
        </div>
      )}
    </div>
  );
}
