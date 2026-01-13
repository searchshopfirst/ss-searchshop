import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useUser } from "@/hooks/use-user";
import { useLocation } from "wouter";
import { Building2, CheckCircle2, Clock } from "lucide-react";
import { useState, useEffect } from "react";

const SHOP_TYPES = [
  { value: "ATV", label: "ATV" },
  { value: "Auto", label: "Auto" },
  { value: "Boat", label: "Boat" },
  { value: "Cycle", label: "Cycle" },
  { value: "PWC", label: "PWC" },
  { value: "RV", label: "RV" },
  { value: "Snowmobile", label: "Snowmobile" },
];

const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"
];

const dealerRegistrationSchema = z.object({
  businessName: z.string().min(2, "Business name must be at least 2 characters"),
  businessAddress: z.string().min(5, "Address is required"),
  businessCity: z.string().min(2, "City is required"),
  businessState: z.string().length(2, "Please select a state"),
  businessZipcode: z.string().regex(/^\d{5}(-\d{4})?$/, "Invalid ZIP code"),
  
  contactName: z.string().min(2, "Contact name is required"),
  contactPhone: z.string().regex(/^[\d\s\-\(\)]+$/, "Invalid phone number"),
  contactEmail: z.string().email("Invalid email address"),
  
  shopTypes: z.array(z.string()).min(1, "Select at least one vehicle type"),
  yearsInBusiness: z.coerce.number().min(0).max(200).optional(),
  numberOfLocations: z.coerce.number().min(1).max(1000).default(1),
  website: z.string().url("Invalid URL").optional().or(z.literal("")),
  taxId: z.string().optional(),
  
  description: z.string().max(1000, "Description must be less than 1000 characters").optional(),
  requestNotes: z.string().max(500, "Notes must be less than 500 characters").optional(),
});

type DealerRegistrationForm = z.infer<typeof dealerRegistrationSchema>;

export default function DealerRegister() {
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Set body background for framed effect
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const form = useForm<DealerRegistrationForm>({
    resolver: zodResolver(dealerRegistrationSchema),
    defaultValues: {
      businessName: "",
      businessAddress: "",
      businessCity: "",
      businessState: "",
      businessZipcode: "",
      contactName: user?.username || "",
      contactPhone: "",
      contactEmail: user?.email || "",
      shopTypes: [],
      yearsInBusiness: undefined,
      numberOfLocations: 1,
      website: "",
      taxId: "",
      description: "",
      requestNotes: "",
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: DealerRegistrationForm) => {
      const response = await fetch("/api/dealer/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || "Failed to submit registration");
      }

      return response.json();
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Registration Submitted",
        description: "Your dealer registration request has been submitted for review. We'll contact you within 2-3 business days.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <div className="container mx-auto max-w-4xl py-6 px-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Building2 className="h-6 w-6" />
                Dealer Registration
              </CardTitle>
              <CardDescription>
                Please sign in to register as a dealer
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                You need to be signed in to register as a dealer on Searchshop.
              </p>
              <Button onClick={() => setLocation("/")}>
                Go to Homepage
              </Button>
            </CardContent>
          </Card>
        </div>
        <BackToTop />
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <div className="container mx-auto max-w-4xl py-6 px-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2 text-green-600 dark:text-green-500">
                <CheckCircle2 className="h-6 w-6" />
                Registration Submitted Successfully
              </CardTitle>
              <CardDescription>
                Your dealer account request is pending review
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-muted rounded-md">
                <Clock className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <p className="font-medium">What happens next?</p>
                  <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
                    <li>• Our team will review your registration within 2-3 business days</li>
                    <li>• We may contact you at {form.getValues("contactEmail")} if we need additional information</li>
                    <li>• Once approved, you'll receive an email with instructions to access your dealer dashboard</li>
                    <li>• You'll need to sign out and sign back in to see your dealer features</li>
                  </ul>
                </div>
              </div>

              <div className="pt-4">
                <Button onClick={() => setLocation("/")} data-testid="button-home">
                  Return to Homepage
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
        <BackToTop />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <div className="container mx-auto max-w-4xl py-6 px-4 flex-1">
        <Card>
        <CardHeader>
          <CardTitle className="text-2xl flex items-center gap-2">
            <Building2 className="h-6 w-6" />
            Register as a Dealer
          </CardTitle>
          <CardDescription>
            Join Searchshop's network of trusted dealers. Fill out the form below to submit your registration request.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => registerMutation.mutate(data))} className="space-y-6">
              {/* Business Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Business Information</h3>
                
                <FormField
                  control={form.control}
                  name="businessName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="ABC Motors & RV" {...field} data-testid="input-business-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="businessAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Address *</FormLabel>
                      <FormControl>
                        <Input placeholder="123 Main Street" {...field} data-testid="input-business-address" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="businessCity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City *</FormLabel>
                        <FormControl>
                          <Input placeholder="Phoenix" {...field} data-testid="input-business-city" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="businessState"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>State *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-business-state">
                              <SelectValue placeholder="Select state" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {US_STATES.map((state) => (
                              <SelectItem key={state} value={state}>
                                {state}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="businessZipcode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ZIP Code *</FormLabel>
                        <FormControl>
                          <Input placeholder="85001" {...field} data-testid="input-business-zipcode" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Contact Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Contact Information</h3>

                <FormField
                  control={form.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} data-testid="input-contact-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="contactPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Phone *</FormLabel>
                        <FormControl>
                          <Input placeholder="(555) 123-4567" {...field} data-testid="input-contact-phone" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="contactEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact Email *</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="contact@example.com" {...field} data-testid="input-contact-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Business Details */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Business Details</h3>

                <FormField
                  control={form.control}
                  name="shopTypes"
                  render={() => (
                    <FormItem>
                      <FormLabel>Vehicle Types You Sell *</FormLabel>
                      <FormDescription>
                        Select all vehicle types your dealership sells
                      </FormDescription>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                        {SHOP_TYPES.map((type) => (
                          <FormField
                            key={type.value}
                            control={form.control}
                            name="shopTypes"
                            render={({ field }) => (
                              <FormItem className="flex items-center space-x-2 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value?.includes(type.value)}
                                    onCheckedChange={(checked) => {
                                      const value = field.value || [];
                                      if (checked) {
                                        field.onChange([...value, type.value]);
                                      } else {
                                        field.onChange(value.filter((v) => v !== type.value));
                                      }
                                    }}
                                    data-testid={`checkbox-shop-type-${type.value.toLowerCase()}`}
                                  />
                                </FormControl>
                                <FormLabel className="font-normal cursor-pointer">
                                  {type.label}
                                </FormLabel>
                              </FormItem>
                            )}
                          />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="yearsInBusiness"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Years in Business</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="10" {...field} data-testid="input-years-in-business" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="numberOfLocations"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Number of Locations</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="1" {...field} data-testid="input-number-of-locations" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="taxId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tax ID (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="12-3456789" {...field} data-testid="input-tax-id" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="https://www.yourwebsite.com" {...field} data-testid="input-website" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Description (Optional)</FormLabel>
                      <FormDescription>
                        Tell us about your dealership (max 1000 characters)
                      </FormDescription>
                      <FormControl>
                        <Textarea 
                          placeholder="We are a family-owned dealership specializing in..." 
                          className="min-h-24"
                          {...field} 
                          data-testid="textarea-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="requestNotes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Additional Notes (Optional)</FormLabel>
                      <FormDescription>
                        Any additional information you'd like to share (max 500 characters)
                      </FormDescription>
                      <FormControl>
                        <Textarea 
                          placeholder="We're interested in joining because..." 
                          className="min-h-20"
                          {...field} 
                          data-testid="textarea-request-notes"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="pt-4 flex gap-4">
                <Button
                  type="submit"
                  disabled={registerMutation.isPending}
                  data-testid="button-submit-registration"
                >
                  {registerMutation.isPending ? "Submitting..." : "Submit Registration"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLocation("/")}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
}
