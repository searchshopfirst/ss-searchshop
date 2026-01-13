import type { Dealer } from "@/lib/db/schema";
import type { Dispatch, SetStateAction } from "react";

export interface BuildMyDealVehicle {
  id: string | number;
  title: string;
  year: number;
  make: string;
  model: string;
  floorplan?: string;
  price: number;
  imageUrls?: string[];
}

export interface BuildMyDealProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: BuildMyDealVehicle;
  dealer: Dealer;
}

export type Step = 1 | 2 | 3 | 4 | 5;

export interface DealFormData {
  vehiclePrice: number;
  downPayment: number;
  
  hasTradeIn: boolean;
  tradeInYear: number | null;
  tradeInMake: string;
  tradeInModel: string;
  tradeInMileage: number | null;
  tradeInCondition: string;
  tradeInEstimatedValue: number | null;
  tradeInNotes: string;
  
  loanTerm: number;
  estimatedApr: number;
  creditScoreRange: string;
  
  extendedWarranty: boolean;
  warrantyMonthlyAmount: number | null;
  warrantyTermMonths: number | null;
  warrantyDetails: string;
  
  gapInsurance: boolean;
  gapMonthlyAmount: number | null;
  
  maintenancePlan: boolean;
  maintenanceMonthlyAmount: number | null;
  maintenancePlanDetails: string;
  
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface Calculations {
  monthlyPayment: number;
  totalPayment: number;
  totalInterest: number;
  loanAmount: number;
  totalWithAddons: number;
  estimatedTaxes: number;
  estimatedFees: number;
  totalDueAtSigning: number;
}

export interface StepProps {
  formData: DealFormData;
  setFormData: Dispatch<SetStateAction<DealFormData>>;
}

export interface StepWithVehicleProps extends StepProps {
  vehicle: BuildMyDealVehicle;
}

export interface StepWithCalculationsProps extends StepProps {
  calculations: Calculations;
}

export interface StepFinancingProps extends StepWithCalculationsProps {
  creditScoreToApr: Record<string, number>;
  onCreditScoreChange: (score: string) => void;
}

export interface StepReviewProps extends StepProps {
  vehicle: BuildMyDealVehicle;
  calculations: Calculations;
  user: { id: string; email: string; firstName?: string; lastName?: string; username?: string } | undefined;
}
