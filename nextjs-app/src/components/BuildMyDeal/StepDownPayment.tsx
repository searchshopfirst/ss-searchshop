import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { getBestFrontExteriorImage } from "@/lib/image-utils";
import { formatCurrency } from "@/lib/utils";
import type { StepWithVehicleProps } from "./types";

export function StepDownPayment({ formData, setFormData, vehicle }: StepWithVehicleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(formData.downPayment.toString());

  const handleInputFocus = () => {
    setIsEditing(true);
    setInputValue(formData.downPayment.toString());
  };

  const handleInputBlur = () => {
    setIsEditing(false);
    const parsed = parseFloat(inputValue) || 0;
    const clamped = Math.max(0, Math.min(parsed, formData.vehiclePrice));
    setFormData(prev => ({ ...prev, downPayment: clamped }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9.]/g, '');
    setInputValue(value);
  };

  return (
    <div className="space-y-6">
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
          <h3 className="font-semibold text-lg">{vehicle.year} {vehicle.make} {vehicle.model}</h3>
          <p className="text-sm text-muted-foreground">{vehicle.floorplan}</p>
          <div className="mt-2">
            <span className="text-2xl font-bold text-primary">
              {formatCurrency(vehicle.price)}
            </span>
          </div>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Down Payment</Label>
              <span className="text-sm text-muted-foreground">
                {Math.round((formData.downPayment / formData.vehiclePrice) * 100)}%
              </span>
            </div>
            <div className="space-y-2">
              <Input
                type="text"
                inputMode="numeric"
                value={isEditing ? inputValue : formatCurrency(formData.downPayment)}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                onChange={handleInputChange}
                data-testid="input-down-payment"
              />
              <Slider
                value={[formData.downPayment]}
                onValueChange={([value]) => {
                  setFormData(prev => ({ ...prev, downPayment: value }));
                  setInputValue(value.toString());
                }}
                min={0}
                max={formData.vehiclePrice}
                step={1000}
                className="w-full"
              />
            </div>
          </div>

          <div className="pt-4 border-t space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Vehicle Price</span>
              <span className="font-medium">{formatCurrency(formData.vehiclePrice)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Down Payment</span>
              <span className="font-medium">{formatCurrency(formData.downPayment)}</span>
            </div>
            <div className="flex items-center justify-between text-primary">
              <span className="font-semibold">Amount to Finance</span>
              <span className="font-bold">{formatCurrency(formData.vehiclePrice - formData.downPayment)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="bg-muted/20 p-4 rounded-lg">
        <p className="text-sm text-center text-muted-foreground">
          Continue to customize your financing terms and add protection plans
        </p>
      </div>
    </div>
  );
}
