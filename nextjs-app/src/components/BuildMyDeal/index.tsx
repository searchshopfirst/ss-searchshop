import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Calculator, ChevronLeft, ChevronRight, Send } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useSignupPrompt } from "@/contexts/signup-prompt-context";
import type { BuildMyDealProps, DealFormData, Step } from "./types";
import { StepDownPayment } from "./StepDownPayment";
import { StepTradeIn } from "./StepTradeIn";
import { StepFinancing } from "./StepFinancing";
import { StepAddons } from "./StepAddons";
import { StepReview } from "./StepReview";

function formatMonthly(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

const creditScoreToApr: Record<string, number> = {
  excellent: 5.5,
  good: 6.5,
  fair: 8.5,
  building: 11.0,
};

export default function BuildMyDeal({ open, onOpenChange, vehicle, dealer }: BuildMyDealProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const { openSignupPrompt } = useSignupPrompt();

  const { data: user } = useQuery<{ id: string; email: string; firstName?: string; lastName?: string; username?: string }>({
    queryKey: ['/api/user'],
  });

  const [formData, setFormData] = useState<DealFormData>({
    vehiclePrice: vehicle.price,
    downPayment: vehicle.price * 0.20,
    
    hasTradeIn: false,
    tradeInYear: null,
    tradeInMake: "",
    tradeInModel: "",
    tradeInMileage: null,
    tradeInCondition: "good",
    tradeInEstimatedValue: null,
    tradeInNotes: "",
    
    loanTerm: 180,
    estimatedApr: 6.5,
    creditScoreRange: "good",
    
    extendedWarranty: false,
    warrantyMonthlyAmount: null,
    warrantyTermMonths: null,
    warrantyDetails: "",
    
    gapInsurance: false,
    gapMonthlyAmount: null,
    
    maintenancePlan: false,
    maintenanceMonthlyAmount: null,
    maintenancePlanDetails: "",
    
    customerName: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || '' : '',
    customerEmail: user?.email || '',
    customerPhone: '',
  });

  const calculations = useMemo(() => {
    const loanAmount = formData.vehiclePrice - formData.downPayment - (formData.tradeInEstimatedValue || 0);
    const monthlyRate = formData.estimatedApr / 100 / 12;
    const numPayments = formData.loanTerm;
    
    if (loanAmount <= 0 || monthlyRate <= 0 || numPayments <= 0) {
      return {
        monthlyPayment: 0,
        totalPayment: 0,
        totalInterest: 0,
        loanAmount: 0,
        totalWithAddons: 0,
        estimatedTaxes: 0,
        estimatedFees: 0,
        totalDueAtSigning: 0,
      };
    }

    const monthlyPayment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / 
                          (Math.pow(1 + monthlyRate, numPayments) - 1);
    const totalPayment = monthlyPayment * numPayments;
    const totalInterest = totalPayment - loanAmount;

    const addonsMonthly = (formData.warrantyMonthlyAmount || 0) + 
                          (formData.gapMonthlyAmount || 0) + 
                          (formData.maintenanceMonthlyAmount || 0);
    const totalWithAddons = monthlyPayment + addonsMonthly;

    const estimatedTaxes = formData.vehiclePrice * 0.07;
    const estimatedFees = 500;
    const totalDueAtSigning = formData.downPayment + estimatedTaxes + estimatedFees;

    return {
      monthlyPayment,
      totalPayment,
      totalInterest,
      loanAmount,
      totalWithAddons,
      estimatedTaxes,
      estimatedFees,
      totalDueAtSigning,
    };
  }, [formData]);

  const handleCreditScoreChange = (score: string) => {
    setFormData(prev => ({
      ...prev,
      creditScoreRange: score,
      estimatedApr: creditScoreToApr[score] || 6.5,
    }));
  };

  const saveDealMutation = useMutation({
    mutationFn: async (dealData: any) => {
      const response = await apiRequest("POST", "/api/deals", dealData);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      toast({
        title: "Deal Saved!",
        description: "Your deal has been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save deal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const submitDealMutation = useMutation({
    mutationFn: async ({ dealId, contactInfo }: { dealId: string; contactInfo?: any }) => {
      return await apiRequest("POST", `/api/deals/${dealId}/submit`, contactInfo || {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      toast({
        title: "Deal Submitted!",
        description: "Your deal has been submitted to the dealer. They'll contact you soon!",
      });
      onOpenChange(false);
      // Prompt anonymous users to sign up after submitting a deal
      if (!user) {
        setTimeout(() => {
          openSignupPrompt('build_my_deal');
        }, 1000);
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit deal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleNext = async () => {
    if (currentStep === 5) {
      const dealData = {
        vehicleId: vehicle.id,
        dealerId: dealer.id,
        ...formData,
        monthlyPayment: calculations.monthlyPayment.toString(),
        totalLoanAmount: calculations.loanAmount.toString(),
        totalInterest: calculations.totalInterest.toString(),
        totalCost: calculations.totalPayment.toString(),
        estimatedTaxes: calculations.estimatedTaxes.toString(),
        estimatedFees: calculations.estimatedFees.toString(),
        totalDueAtSigning: calculations.totalDueAtSigning.toString(),
      };

      try {
        const savedDeal = await saveDealMutation.mutateAsync(dealData);
        
        const contactInfo = user ? {} : {
          customerName: formData.customerName,
          customerEmail: formData.customerEmail,
          customerPhone: formData.customerPhone,
        };
        
        await submitDealMutation.mutateAsync({
          dealId: savedDeal.deal.id,
          contactInfo,
        });
      } catch (error) {
        console.error("Error submitting deal:", error);
      }
    } else {
      setCurrentStep((currentStep + 1) as Step);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep((currentStep - 1) as Step);
    }
  };

  const handleSaveDraft = async () => {
    const dealData = {
      vehicleId: vehicle.id,
      dealerId: dealer.id,
      ...formData,
      monthlyPayment: calculations.monthlyPayment.toString(),
      totalLoanAmount: calculations.loanAmount.toString(),
      totalInterest: calculations.totalInterest.toString(),
      totalCost: calculations.totalPayment.toString(),
      estimatedTaxes: calculations.estimatedTaxes.toString(),
      estimatedFees: calculations.estimatedFees.toString(),
      totalDueAtSigning: calculations.totalDueAtSigning.toString(),
      status: 'draft',
    };

    try {
      await saveDealMutation.mutateAsync(dealData);
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving draft:", error);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <StepDownPayment formData={formData} setFormData={setFormData} vehicle={vehicle} />;
      case 2:
        return <StepTradeIn formData={formData} setFormData={setFormData} />;
      case 3:
        return (
          <StepFinancing 
            formData={formData} 
            setFormData={setFormData} 
            calculations={calculations}
            creditScoreToApr={creditScoreToApr}
            onCreditScoreChange={handleCreditScoreChange}
          />
        );
      case 4:
        return <StepAddons formData={formData} setFormData={setFormData} calculations={calculations} />;
      case 5:
        return (
          <StepReview 
            formData={formData} 
            setFormData={setFormData} 
            vehicle={vehicle} 
            calculations={calculations}
            user={user}
          />
        );
      default:
        return null;
    }
  };

  const stepTitles = [
    "Vehicle & Down Payment",
    "Trade-In (Optional)",
    "Financing Terms",
    "Protection Plans",
    "Review & Submit"
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="max-w-full md:max-w-2xl h-full md:h-auto max-h-full md:max-h-[90vh] top-0 md:top-[50%] bottom-0 md:bottom-auto left-0 md:left-[50%] right-0 md:right-auto translate-x-0 md:translate-x-[-50%] translate-y-0 md:translate-y-[-50%] overflow-hidden flex flex-col rounded-none md:rounded-lg p-4 md:p-6"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calculator className="w-5 h-5" />
            Build My Deal
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure your payment and financing options for this vehicle
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          {[1, 2, 3, 4, 5].map((step) => (
            <div
              key={step}
              className={`flex-1 h-2 rounded-full ${
                step <= currentStep ? 'bg-primary' : 'bg-muted'
              }`}
            />
          ))}
        </div>

        <div className="text-sm text-center text-muted-foreground">
          Step {currentStep} of 5: {stepTitles[currentStep - 1]}
        </div>

        <Card className="bg-primary text-primary-foreground">
          <CardContent className="py-3 px-4 flex items-center justify-between">
            <span className="text-sm font-medium">Estimated Monthly</span>
            <span className="text-2xl font-bold">
              {formatMonthly(calculations.totalWithAddons)}
            </span>
          </CardContent>
        </Card>

        <div className="flex-1 overflow-y-auto px-1">
          {renderStep()}
        </div>

        <div className="flex items-center justify-between pt-4 border-t gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleSaveDraft}
            disabled={saveDealMutation.isPending}
            data-testid="button-save-draft"
          >
            Save Draft
          </Button>

          <div className="flex items-center gap-2">
            {currentStep > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={handlePrevious}
                data-testid="button-previous"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Previous
              </Button>
            )}
            
            <Button
              type="button"
              onClick={handleNext}
              disabled={saveDealMutation.isPending || submitDealMutation.isPending}
              data-testid="button-next"
            >
              {currentStep === 5 ? (
                <>
                  {submitDealMutation.isPending ? (
                    <>Submitting...</>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-1" />
                      Submit to Dealer
                    </>
                  )}
                </>
              ) : (
                <>
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
