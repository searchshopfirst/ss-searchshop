"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { FileCheck, CheckCircle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PreQualificationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicleTitle?: string;
  vehiclePrice?: number;
}

export function PreQualificationModal({ 
  open, 
  onOpenChange,
  vehicleTitle,
  vehiclePrice 
}: PreQualificationModalProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<"form" | "submitting" | "success">("form");
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    creditScore: "",
    annualIncome: "",
    employmentStatus: "",
    downPayment: "",
    agreeToTerms: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.agreeToTerms) {
      toast({
        title: "Please agree to terms",
        description: "You must agree to the terms and conditions to continue.",
        variant: "destructive",
      });
      return;
    }

    setStep("submitting");
    
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setStep("success");
  };

  const handleClose = () => {
    setStep("form");
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      creditScore: "",
      annualIncome: "",
      employmentStatus: "",
      downPayment: "",
      agreeToTerms: false,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        {step === "success" ? (
          <>
            <div className="py-8 text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="text-xl font-bold">Application Submitted!</h3>
                <p className="text-muted-foreground mt-2">
                  Thank you for your pre-qualification request. Our lending partners will review your information and contact you within 24-48 hours with personalized financing options.
                </p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-sm text-left">
                <p className="font-medium mb-2">What happens next?</p>
                <ul className="space-y-1 text-muted-foreground">
                  <li>1. Lenders review your application (no credit impact)</li>
                  <li>2. You'll receive personalized rate offers via email</li>
                  <li>3. Compare offers and choose the best option</li>
                  <li>4. Complete financing with your selected lender</li>
                </ul>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleClose} className="w-full">
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-primary" />
                Get Pre-Qualified
              </DialogTitle>
              <DialogDescription>
                Check your financing options with no impact to your credit score
              </DialogDescription>
            </DialogHeader>

            {vehicleTitle && (
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <p className="font-medium">{vehicleTitle}</p>
                {vehiclePrice && vehiclePrice > 0 && (
                  <p className="text-muted-foreground">
                    Price: ${vehiclePrice.toLocaleString()}
                  </p>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="firstName" className="text-sm">First Name</Label>
                  <Input
                    id="firstName"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                    data-testid="input-prequalify-firstname"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastName" className="text-sm">Last Name</Label>
                  <Input
                    id="lastName"
                    required
                    value={formData.lastName}
                    onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                    data-testid="input-prequalify-lastname"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  data-testid="input-prequalify-email"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-sm">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                  data-testid="input-prequalify-phone"
                />
              </div>

              <Separator />

              <div className="space-y-1.5">
                <Label htmlFor="creditScore" className="text-sm">Estimated Credit Score</Label>
                <Select 
                  value={formData.creditScore} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, creditScore: value }))}
                >
                  <SelectTrigger data-testid="select-prequalify-credit">
                    <SelectValue placeholder="Select range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="excellent">Excellent (720+)</SelectItem>
                    <SelectItem value="good">Good (680-719)</SelectItem>
                    <SelectItem value="fair">Fair (640-679)</SelectItem>
                    <SelectItem value="building">Building Credit (&lt;640)</SelectItem>
                    <SelectItem value="unknown">Not Sure</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="employmentStatus" className="text-sm">Employment Status</Label>
                <Select 
                  value={formData.employmentStatus} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, employmentStatus: value }))}
                >
                  <SelectTrigger data-testid="select-prequalify-employment">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employed">Employed Full-Time</SelectItem>
                    <SelectItem value="part-time">Employed Part-Time</SelectItem>
                    <SelectItem value="self-employed">Self-Employed</SelectItem>
                    <SelectItem value="retired">Retired</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="annualIncome" className="text-sm">Annual Income</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                    <Input
                      id="annualIncome"
                      type="number"
                      className="pl-6"
                      placeholder="75,000"
                      value={formData.annualIncome}
                      onChange={(e) => setFormData(prev => ({ ...prev, annualIncome: e.target.value }))}
                      data-testid="input-prequalify-income"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="downPayment" className="text-sm">Down Payment</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                    <Input
                      id="downPayment"
                      type="number"
                      className="pl-6"
                      placeholder="5,000"
                      value={formData.downPayment}
                      onChange={(e) => setFormData(prev => ({ ...prev, downPayment: e.target.value }))}
                      data-testid="input-prequalify-downpayment"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-2 pt-2">
                <Checkbox
                  id="terms"
                  checked={formData.agreeToTerms}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, agreeToTerms: checked === true }))}
                  data-testid="checkbox-prequalify-terms"
                />
                <label htmlFor="terms" className="text-xs text-muted-foreground leading-tight cursor-pointer">
                  I agree to receive financing offers and understand this is a soft credit check with no impact to my credit score. I consent to being contacted by lending partners.
                </label>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={step === "submitting"}
                  className="text-white"
                  style={{ backgroundColor: '#0066cc' }}
                  data-testid="button-submit-prequalify"
                >
                  {step === "submitting" ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Check My Options"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
