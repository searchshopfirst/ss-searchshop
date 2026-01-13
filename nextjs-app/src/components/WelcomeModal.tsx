"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  Heart, 
  Search, 
  Bell, 
  MessageCircle, 
  Sparkles, 
  Mail,
  CheckCircle2,
  Car,
  Ship,
  Truck
} from "lucide-react";

interface WelcomeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail?: string;
}

export function WelcomeModal({ open, onOpenChange, userEmail }: WelcomeModalProps) {
  const features = [
    {
      icon: Search,
      title: "Search All Verticals",
      description: "Browse RVs, boats, motorcycles, ATVs, autos, and snowmobiles all in one place"
    },
    {
      icon: Heart,
      title: "Save Your Favorites",
      description: "Keep track of vehicles you love and compare them side by side"
    },
    {
      icon: Bell,
      title: "Get Price Drop Alerts",
      description: "Be notified when prices drop on your saved vehicles"
    },
    {
      icon: Sparkles,
      title: "Vehiscore Matching",
      description: "Our AI-powered quiz finds vehicles that match your lifestyle perfectly"
    },
    {
      icon: MessageCircle,
      title: "Contact Dealers Directly",
      description: "Send inquiries, request quotes, and schedule test drives instantly"
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center pb-2">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-primary" />
          </div>
          <DialogTitle className="text-2xl font-bold">
            Welcome to Searchshop!
          </DialogTitle>
          <DialogDescription className="text-base">
            Your account has been created successfully. Here's what you can do now:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-4">
          {features.map((feature, index) => (
            <div 
              key={index}
              className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
            >
              <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <feature.icon className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">{feature.title}</h4>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-sm text-blue-900 dark:text-blue-100">
                Check Your Email
              </h4>
              <p className="text-sm text-blue-700 dark:text-blue-300">
                We've sent a welcome email to{" "}
                <span className="font-medium">{userEmail || "your inbox"}</span>. 
                Keep an eye out for exclusive deals and tips!
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button 
            className="flex-1" 
            onClick={() => {
              onOpenChange(false);
              window.location.href = "/";
            }}
            data-testid="button-start-browsing"
          >
            <Search className="w-4 h-4 mr-2" />
            Start Browsing
          </Button>
          <Button 
            variant="outline" 
            className="flex-1"
            onClick={() => {
              onOpenChange(false);
              window.location.href = "/vehiscore";
            }}
            data-testid="button-take-quiz"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Take the Vehiscore Quiz
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
