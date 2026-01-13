"use client";

import { useState, useEffect } from "react";
import { useLocation, useSearch } from "@/lib/router-adapter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ArrowLeft, ArrowRight, PackageCheck, Check, Upload, DollarSign, MapPin, FileText, Image as ImageIcon, CreditCard } from "lucide-react";
import PhotoUpload, { type UploadedPhoto } from "@/components/PhotoUpload";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";

// Load Stripe
const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY 
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY)
  : null;

// Package definitions
const packages: Record<string, { name: string; price: number; tagline: string; features: string[] }> = {
  starter: { 
    name: "Starter", 
    price: 49, 
    tagline: "Essential listing package",
    features: ["5 photos", "30-day listing", "Basic exposure"]
  },
  premium: { 
    name: "Premium", 
    price: 99, 
    tagline: "Elevate your listing",
    features: ["15 photos", "60-day listing", "Featured badge", "Priority support"]
  },
  pro: { 
    name: "Pro", 
    price: 199, 
    tagline: "3x the exposure",
    features: ["25 photos", "90-day listing", "Featured badge", "Homepage spotlight", "Social media promotion"]
  },
  elite: { 
    name: "Elite", 
    price: 349, 
    tagline: "Maximum exposure",
    features: ["Unlimited photos", "120-day listing", "Featured badge", "Homepage spotlight", "Social media promotion", "Video listing", "Verified seller badge", "Priority support"]
  }
};

const DEALER_EXCHANGE_PRICE = 99;

// Vertical configuration for all vehicle types
const verticalConfig: Record<string, { 
  singular: string; 
  plural: string; 
  typeLabel: string;
  types: string[];
}> = {
  rv: {
    singular: 'RV',
    plural: 'RVs',
    typeLabel: 'RV Type',
    types: ["Class A", "Class B", "Class C", "Fifth Wheel", "Travel Trailer", "Toy Hauler", "Pop-Up Camper", "Truck Camper", "Park Model"]
  },
  boat: {
    singular: 'Boat',
    plural: 'Boats',
    typeLabel: 'Boat Type',
    types: ["Pontoon", "Fishing", "Bowrider", "Center Console", "Deck Boat", "Cruiser", "PWC/Jet Ski", "Sailboat", "Cabin Cruiser"]
  },
  cycle: {
    singular: 'Motorcycle',
    plural: 'Motorcycles',
    typeLabel: 'Motorcycle Type',
    types: ["Sport", "Cruiser", "Touring", "Adventure", "Dual Sport", "Standard", "Scooter", "Dirt Bike"]
  },
  atv: {
    singular: 'ATV',
    plural: 'ATVs',
    typeLabel: 'ATV Type',
    types: ["Sport ATV", "Utility ATV", "Side-by-Side/UTV", "Youth ATV"]
  },
  auto: {
    singular: 'Vehicle',
    plural: 'Vehicles',
    typeLabel: 'Vehicle Type',
    types: ["Sedan", "SUV", "Truck", "Van", "Coupe", "Hatchback", "Convertible", "Wagon"]
  },
  snowmobile: {
    singular: 'Snowmobile',
    plural: 'Snowmobiles',
    typeLabel: 'Snowmobile Type',
    types: ["Trail", "Mountain", "Crossover", "Touring", "Performance", "Youth"]
  },
};

// Form schema for each step
const step1Schema = z.object({
  year: z.coerce.number().min(1960).max(new Date().getFullYear() + 2),
  make: z.string().min(1, "Make is required"),
  model: z.string().min(1, "Model is required"),
  vehicleType: z.string().optional(),
  condition: z.enum(["new", "used"]),
  vin: z.string().optional(),
  mileage: z.coerce.number().min(0),
  length: z.coerce.number().optional(),
  sleeps: z.coerce.number().optional(),
});

const step2Schema = z.object({
  price: z.coerce.number().min(1, "Price is required"),
  title: z.string().min(10, "Title must be at least 10 characters"),
  description: z.string().min(50, "Description must be at least 50 characters"),
  floorplan: z.string().optional(),
  features: z.array(z.string()).optional(),
});

const step3Schema = z.object({
  primaryImageUrl: z.string().optional(),
  videoUrl: z.string().url().optional().or(z.literal("")),
});

// Dynamic schema for step 4 based on authentication status
const createStep4Schema = (isLoggedIn: boolean) => z.object({
  city: z.string().min(1, "City is required"),
  state: z.string().min(2, "State is required"),
  zipcode: z.string().min(5, "ZIP code is required"),
  sellerPhone: z.string().optional(),
  sellerEmail: z.string().email("Valid email is required"),
  preferredContact: z.enum(["email", "phone", "both"]).default("email"),
  // Account creation fields for anonymous users
  ...(isLoggedIn ? {} : {
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
}).refine((data: any) => {
  if (isLoggedIn) return true;
  return data.password === data.confirmPassword;
}, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type FormData = z.infer<typeof step1Schema> & z.infer<typeof step2Schema> & z.infer<typeof step3Schema> & z.infer<ReturnType<typeof createStep4Schema>> & {
  password?: string;
  confirmPassword?: string;
};

const steps = [
  { number: 1, title: "Vehicle Basics", icon: FileText },
  { number: 2, title: "Details & Pricing", icon: DollarSign },
  { number: 3, title: "Photos & Media", icon: ImageIcon },
  { number: 4, title: "Contact & Location", icon: MapPin },
  { number: 5, title: "Review & Payment", icon: CreditCard },
];

const usStates = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

function StepIndicator({ currentStep }: { currentStep: number }) {
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => (
          <div key={step.number} className="flex items-center flex-1">
            <div className="flex flex-col items-center flex-1">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                currentStep > step.number 
                  ? "bg-primary border-primary text-primary-foreground"
                  : currentStep === step.number
                  ? "border-primary text-primary"
                  : "border-muted text-muted-foreground"
              }`}>
                {currentStep > step.number ? (
                  <Check className="w-5 h-5" />
                ) : (
                  <step.icon className="w-5 h-5" />
                )}
              </div>
              <div className="mt-2 text-xs font-medium text-center hidden sm:block">
                {step.title}
              </div>
            </div>
            {index < steps.length - 1 && (
              <div className={`h-0.5 flex-1 mx-2 transition-colors ${
                currentStep > step.number ? "bg-primary" : "bg-muted"
              }`} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function PaymentForm({ amount, onSuccess }: { amount: number; onSuccess: (paymentIntentId: string) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

      if (error) {
        toast({
          title: "Payment Failed",
          description: error.message,
          variant: "destructive",
        });
      } else if (paymentIntent && paymentIntent.status === "succeeded") {
        toast({
          title: "Payment Successful",
          description: "Your listing is being processed!",
        });
        onSuccess(paymentIntent.id);
      }
    } catch (err: any) {
      toast({
        title: "Payment Error",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />
      <Button 
        type="submit" 
        className="w-full" 
        size="lg"
        disabled={!stripe || isProcessing}
        data-testid="button-complete-payment"
      >
        {isProcessing ? "Processing..." : `Pay $${amount}`}
      </Button>
    </form>
  );
}

export default function CreateListing() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const packageId = searchParams.get("package") || "starter";
  const vertical = searchParams.get("vertical") || "rv";
  const config = verticalConfig[vertical] || verticalConfig.rv;
  const selectedPackage = packages[packageId] || packages.starter;
  const { toast } = useToast();

  const [currentStep, setCurrentStep] = useState(1);
  const [dealerExchangeAccess, setDealerExchangeAccess] = useState(false);
  const [featureInput, setFeatureInput] = useState("");
  const [featuresList, setFeaturesList] = useState<string[]>([]);
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const [clientSecret, setClientSecret] = useState<string>("");
  const [formData, setFormData] = useState<Partial<FormData>>({
    condition: "used",
    preferredContact: "email",
  });

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Get current user
  const { data: user } = useQuery({
    queryKey: ['/api/auth/me'],
  });

  // Calculate total price
  const totalPrice = selectedPackage.price + (dealerExchangeAccess ? DEALER_EXCHANGE_PRICE : 0);

  // Form for current step
  const getCurrentSchema = () => {
    switch (currentStep) {
      case 1: return step1Schema;
      case 2: return step2Schema;
      case 3: return step3Schema;
      case 4: return createStep4Schema(!!user);
      default: return z.object({});
    }
  };

  const form = useForm({
    resolver: zodResolver(getCurrentSchema()),
    defaultValues: formData,
  });

  // Create payment intent mutation
  const createPaymentIntent = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/create-listing-payment-intent", {
        amount: totalPrice,
        packageTier: packageId,
        dealerExchangeAccess,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setClientSecret(data.clientSecret);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to initialize payment",
        variant: "destructive",
      });
    },
  });

  // Submit listing mutation
  const submitListing = useMutation({
    mutationFn: async (paymentIntentId: string) => {
      const response = await apiRequest("POST", "/api/private-seller-listings", {
        ...formData,
        packageTier: packageId,
        dealerExchangeAccess,
        features: featuresList,
        stripePaymentIntentId: paymentIntentId,
        paidAmount: totalPrice,
        // Include password for anonymous users to create account
        ...((!user && formData.password) ? { password: formData.password } : {}),
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Listing Submitted!",
        description: "Your listing is pending admin approval. You'll receive an email notification once it's reviewed.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/private-seller-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      // Redirect to seller dashboard
      setLocation("/seller/dashboard");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit listing",
        variant: "destructive",
      });
    },
  });

  const handleNext = async () => {
    const isValid = await form.trigger();
    if (!isValid) return;

    // Save current step data
    const stepData = form.getValues();
    setFormData((prev) => ({ ...prev, ...stepData }));

    if (currentStep === 4) {
      // Moving to payment step - create payment intent
      createPaymentIntent.mutate();
    }

    setCurrentStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setCurrentStep((prev) => prev - 1);
  };

  const handlePaymentSuccess = (paymentIntentId: string) => {
    submitListing.mutate(paymentIntentId);
  };

  const addFeature = () => {
    if (featureInput.trim()) {
      setFeaturesList([...featuresList, featureInput.trim()]);
      setFeatureInput("");
    }
  };

  const removeFeature = (index: number) => {
    setFeaturesList(featuresList.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      {/* Breadcrumb */}
      <div className="max-w-screen-2xl mx-auto px-4 py-4 border-b">
        <nav className="text-sm text-muted-foreground" data-testid="breadcrumb-nav">
          <a href="/" className="hover:text-foreground">Home</a>
          <span className="mx-2">/</span>
          <a href="/sell" className="hover:text-foreground">Sell Your {config.singular}</a>
          <span className="mx-2">/</span>
          <span className="text-foreground">Create Listing</span>
        </nav>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => setLocation("/sell")}
            className="mb-4"
            data-testid="button-back-to-packages"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Packages
          </Button>
          
          <div className="flex items-center gap-4 mb-2">
            <PackageCheck className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-bold">Create Your {config.singular} Listing</h1>
          </div>
          <p className="text-lg text-muted-foreground">
            {selectedPackage.name} Package - ${totalPrice} total
          </p>
        </div>

        {/* Step Indicator */}
        <StepIndicator currentStep={currentStep} />

        {/* Form Content */}
        <Form {...form}>
          <form className="space-y-6">
            {/* Step 1: Vehicle Basics */}
            {currentStep === 1 && (
              <Card data-testid="card-step-1">
                <CardHeader>
                  <CardTitle>Vehicle Basics</CardTitle>
                  <CardDescription>Tell us about your {config.singular.toLowerCase()}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="year"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Year *</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="2020" {...field} data-testid="input-year" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="make"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Make *</FormLabel>
                          <FormControl>
                            <Input placeholder="Thor" {...field} data-testid="input-make" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="model"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Model *</FormLabel>
                        <FormControl>
                          <Input placeholder="Ace 30.4" {...field} data-testid="input-model" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="vehicleType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{config.typeLabel}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-vehicle-type">
                              <SelectValue placeholder={`Select ${config.typeLabel.toLowerCase()}`} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {config.types.map((type) => (
                              <SelectItem key={type} value={type}>{type}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="condition"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Condition *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-condition">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="new">New</SelectItem>
                            <SelectItem value="used">Used</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="mileage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mileage *</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="50000" {...field} data-testid="input-mileage" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="vin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>VIN</FormLabel>
                          <FormControl>
                            <Input placeholder="1FDEE3FL2GDC12345" {...field} data-testid="input-vin" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="length"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Length (feet)</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="30" {...field} data-testid="input-length" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="sleeps"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sleeps</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="4" {...field} data-testid="input-sleeps" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 2: Details & Pricing */}
            {currentStep === 2 && (
              <Card data-testid="card-step-2">
                <CardHeader>
                  <CardTitle>Details & Pricing</CardTitle>
                  <CardDescription>Make your listing stand out</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Asking Price *</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="75000" {...field} data-testid="input-price" />
                        </FormControl>
                        <FormDescription>Enter your asking price in dollars</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Listing Title *</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="2020 Thor Ace 30.4 - Excellent Condition, Low Miles" 
                            {...field} 
                            data-testid="input-title"
                          />
                        </FormControl>
                        <FormDescription>Create an attention-grabbing title (min 10 characters)</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description *</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder={`Describe your ${config.singular.toLowerCase()} in detail - condition, features, recent maintenance, upgrades, etc.`}
                            className="min-h-[150px]"
                            {...field}
                            data-testid="input-description"
                          />
                        </FormControl>
                        <FormDescription>Provide a detailed description (min 50 characters)</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="floorplan"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Floorplan</FormLabel>
                        <FormControl>
                          <Input placeholder="Rear bedroom, front living" {...field} data-testid="input-floorplan" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2">
                    <Label>Key Features</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add a feature (e.g., Solar panels, Generator, Slide-outs)"
                        value={featureInput}
                        onChange={(e) => setFeatureInput(e.target.value)}
                        onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addFeature())}
                        data-testid="input-feature"
                      />
                      <Button type="button" onClick={addFeature} data-testid="button-add-feature">
                        Add
                      </Button>
                    </div>
                    {featuresList.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {featuresList.map((feature, index) => (
                          <Badge key={index} variant="secondary" className="gap-1">
                            {feature}
                            <button
                              type="button"
                              onClick={() => removeFeature(index)}
                              className="ml-1 hover:text-destructive"
                              data-testid={`button-remove-feature-${index}`}
                            >
                              ×
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Step 3: Photos & Media */}
            {currentStep === 3 && (
              <Card data-testid="card-step-3">
                <CardHeader>
                  <CardTitle>Photos & Media</CardTitle>
                  <CardDescription>
                    {selectedPackage.name === "Starter" && "Upload up to 5 photos"}
                    {selectedPackage.name === "Premium" && "Upload up to 15 photos"}
                    {selectedPackage.name === "Pro" && "Upload up to 30 photos"}
                    {selectedPackage.name === "Elite" && "Upload up to 50 photos"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <PhotoUpload
                    maxPhotos={
                      selectedPackage.name === "Starter" ? 5 :
                      selectedPackage.name === "Premium" ? 15 :
                      selectedPackage.name === "Pro" ? 30 : 50
                    }
                    onPhotosChange={setUploadedPhotos}
                    existingPhotos={uploadedPhotos}
                  />

                  {(selectedPackage.name === "Elite" || selectedPackage.name === "Pro") && (
                    <FormField
                      control={form.control}
                      name="videoUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Video URL (YouTube or Vimeo)</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="https://youtube.com/watch?v=..."
                              {...field}
                              data-testid="input-video-url"
                            />
                          </FormControl>
                          <FormDescription>Add a video tour of your {config.singular.toLowerCase()}</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </CardContent>
              </Card>
            )}

            {/* Step 4: Contact & Location */}
            {currentStep === 4 && (
              <Card data-testid="card-step-4">
                <CardHeader>
                  <CardTitle>Contact & Location</CardTitle>
                  <CardDescription>How should buyers reach you?</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City *</FormLabel>
                          <FormControl>
                            <Input placeholder="Orlando" {...field} data-testid="input-city" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-state">
                                <SelectValue placeholder="Select state" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {usStates.map((state) => (
                                <SelectItem key={state} value={state}>{state}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="zipcode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ZIP Code *</FormLabel>
                        <FormControl>
                          <Input placeholder="32819" {...field} data-testid="input-zipcode" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sellerEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address *</FormLabel>
                        <FormControl>
                          <Input 
                            type="email" 
                            placeholder="seller@example.com" 
                            defaultValue={(user as any)?.email || ""}
                            {...field} 
                            data-testid="input-seller-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Account Creation Fields for Anonymous Users */}
                  {!user && (
                    <>
                      <div className="border-t pt-4">
                        <h4 className="font-semibold text-sm mb-4 text-muted-foreground">Create Your Account</h4>
                        <p className="text-sm text-muted-foreground mb-4">
                          Create an account to manage your listing and track inquiries.
                        </p>
                        <div className="space-y-4">
                          <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Password *</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="password" 
                                    placeholder="Minimum 8 characters" 
                                    {...field} 
                                    data-testid="input-password"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="confirmPassword"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Confirm Password *</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="password" 
                                    placeholder="Re-enter your password" 
                                    {...field} 
                                    data-testid="input-confirm-password"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <FormField
                    control={form.control}
                    name="sellerPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="(555) 123-4567" {...field} data-testid="input-seller-phone" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="preferredContact"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Contact Method *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-preferred-contact">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="email">Email</SelectItem>
                            <SelectItem value="phone">Phone</SelectItem>
                            <SelectItem value="both">Both</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            )}

            {/* Step 5: Review & Payment */}
            {currentStep === 5 && (
              <div className="space-y-6">
                <Card data-testid="card-step-5">
                  <CardHeader>
                    <CardTitle>Review Your Listing</CardTitle>
                    <CardDescription>Please review all details before payment</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Vehicle Summary */}
                    <div>
                      <h3 className="font-semibold mb-2">Vehicle Information</h3>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div className="text-muted-foreground">Year/Make/Model:</div>
                        <div>{formData.year} {formData.make} {formData.model}</div>
                        
                        <div className="text-muted-foreground">Type:</div>
                        <div>{formData.vehicleType || "Not specified"}</div>
                        
                        <div className="text-muted-foreground">Condition:</div>
                        <div className="capitalize">{formData.condition}</div>
                        
                        <div className="text-muted-foreground">Mileage:</div>
                        <div>{formData.mileage?.toLocaleString()} miles</div>
                        
                        <div className="text-muted-foreground">Price:</div>
                        <div className="font-semibold text-lg">${formData.price?.toLocaleString()}</div>
                      </div>
                    </div>

                    {/* Location */}
                    <div>
                      <h3 className="font-semibold mb-2">Location</h3>
                      <p className="text-sm">{formData.city}, {formData.state} {formData.zipcode}</p>
                    </div>

                    {/* Package Details */}
                    <div>
                      <h3 className="font-semibold mb-2">Package & Pricing</h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>{selectedPackage.name} Package</span>
                          <span>${selectedPackage.price}</span>
                        </div>
                        {dealerExchangeAccess && (
                          <div className="flex justify-between">
                            <span>Dealer Exchange Access</span>
                            <span>${DEALER_EXCHANGE_PRICE}</span>
                          </div>
                        )}
                        <div className="border-t pt-2 flex justify-between font-semibold">
                          <span>Total</span>
                          <span>${totalPrice}</span>
                        </div>
                      </div>
                    </div>

                    {/* Dealer Exchange Option */}
                    {!dealerExchangeAccess && (
                      <div className="bg-primary/5 p-4 rounded-lg">
                        <div className="flex items-start gap-3">
                          <Checkbox
                            id="dealer-exchange"
                            checked={dealerExchangeAccess}
                            onCheckedChange={(checked) => setDealerExchangeAccess(checked as boolean)}
                            data-testid="checkbox-dealer-exchange"
                          />
                          <div className="flex-1">
                            <label htmlFor="dealer-exchange" className="font-semibold cursor-pointer">
                              Add Dealer Exchange Access (+${DEALER_EXCHANGE_PRICE})
                            </label>
                            <p className="text-sm text-muted-foreground mt-1">
                              Get your listing seen by our network of 500+ verified {config.singular.toLowerCase()} dealers actively looking to buy inventory
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Payment Section */}
                {stripePromise && clientSecret && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Payment Information</CardTitle>
                      <CardDescription>Secure payment powered by Stripe</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Elements stripe={stripePromise} options={{ clientSecret }}>
                        <PaymentForm amount={totalPrice} onSuccess={handlePaymentSuccess} />
                      </Elements>
                    </CardContent>
                  </Card>
                )}

                {!stripePromise && (
                  <Card className="border-yellow-500/50 bg-yellow-500/5">
                    <CardContent className="pt-6">
                      <p className="text-sm text-muted-foreground">
                        Payment processing is currently unavailable. Please contact support to complete your listing.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* Navigation Buttons */}
            {currentStep < 5 && (
              <div className="flex justify-between pt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={currentStep === 1}
                  data-testid="button-back"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={handleNext}
                  data-testid="button-next"
                >
                  Next
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            )}
          </form>
        </Form>
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
}
