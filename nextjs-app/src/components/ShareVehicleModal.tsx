"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mail, Link2, MessageCircle, Copy, Check, Facebook, X } from "lucide-react";
import { SiFacebook } from "react-icons/si";

interface VehicleShareData {
  title: string;
  year?: number;
  make?: string;
  model?: string;
  price: number;
  mileage?: number | null;
  condition?: string;
  dealerName?: string;
  dealerCity?: string;
  dealerState?: string;
  imageUrl?: string;
  url: string;
}

interface ShareVehicleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: VehicleShareData;
}

export function ShareVehicleModal({ open, onOpenChange, vehicle }: ShareVehicleModalProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const formatPrice = (price: number) => {
    if (price <= 0) return "Call for Price";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const formatMileage = (mileage: number | null | undefined) => {
    if (!mileage) return null;
    return new Intl.NumberFormat("en-US").format(mileage) + " mi";
  };

  const vehicleTitle = vehicle.title || `${vehicle.year || ''} ${vehicle.make || ''} ${vehicle.model || ''}`.trim();
  const priceText = formatPrice(vehicle.price);
  const mileageText = formatMileage(vehicle.mileage);
  const locationText = [vehicle.dealerCity, vehicle.dealerState].filter(Boolean).join(", ");

  const emailSubject = `Check out this ${vehicleTitle} - ${priceText}`;
  
  const emailBody = `I found this vehicle and thought you might be interested!

${vehicleTitle}
${priceText}
${vehicle.condition ? `Condition: ${vehicle.condition}` : ''}
${mileageText ? `Mileage: ${mileageText}` : ''}
${vehicle.dealerName ? `Dealer: ${vehicle.dealerName}` : ''}
${locationText ? `Location: ${locationText}` : ''}

View the full listing here:
${vehicle.url}

---
Shared via SearchShop - Your trusted vehicle marketplace`;

  const smsBody = `Check out this ${vehicleTitle} for ${priceText}! ${vehicle.url}`;

  const handleEmailShare = () => {
    const mailtoUrl = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    window.open(mailtoUrl, '_blank');
    onOpenChange(false);
  };

  const handleSmsShare = () => {
    const smsUrl = `sms:?body=${encodeURIComponent(smsBody)}`;
    window.open(smsUrl, '_blank');
    onOpenChange(false);
  };

  const handleFacebookShare = () => {
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(vehicle.url)}`;
    window.open(fbUrl, '_blank', 'width=600,height=400');
    onOpenChange(false);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(vehicle.url);
      setCopied(true);
      toast({ title: "Link copied!", description: "The vehicle link has been copied to your clipboard." });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({ title: "Failed to copy", description: "Please try again.", variant: "destructive" });
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: vehicleTitle,
          text: `${vehicleTitle} - ${priceText}`,
          url: vehicle.url,
        });
        onOpenChange(false);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          handleCopyLink();
        }
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-0 sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded-lg flex flex-col overflow-hidden">
        <div className="p-6 flex-1 overflow-y-auto">
          <DialogHeader className="mb-6">
            <DialogTitle>Share this vehicle</DialogTitle>
            <DialogDescription className="sr-only">Share vehicle listing via email, text, or social media</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <p className="font-semibold text-base mb-1">{vehicleTitle}</p>
              <p className="text-xl font-bold text-primary mb-1">{priceText}</p>
              {locationText && (
                <p className="text-sm text-muted-foreground">{locationText}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="flex flex-col items-center gap-2 h-auto py-6 hover-elevate active-elevate-2"
                onClick={handleEmailShare}
                data-testid="share-email"
              >
                <Mail className="w-6 h-6" />
                <span className="text-sm">Email</span>
              </Button>

              <Button
                variant="outline"
                className="flex flex-col items-center gap-2 h-auto py-6 hover-elevate active-elevate-2"
                onClick={handleSmsShare}
                data-testid="share-sms"
              >
                <MessageCircle className="w-6 h-6" />
                <span className="text-sm">Text Message</span>
              </Button>

              <Button
                variant="outline"
                className="flex flex-col items-center gap-2 h-auto py-6 hover-elevate active-elevate-2"
                onClick={handleFacebookShare}
                data-testid="share-facebook"
              >
                <SiFacebook className="w-6 h-6 text-[#1877F2]" />
                <span className="text-sm">Facebook</span>
              </Button>

              <Button
                variant="outline"
                className="flex flex-col items-center gap-2 h-auto py-6 hover-elevate active-elevate-2"
                onClick={handleCopyLink}
                data-testid="share-copy"
              >
                {copied ? <Check className="w-6 h-6 text-green-500" /> : <Link2 className="w-6 h-6" />}
                <span className="text-sm">{copied ? "Copied!" : "Copy Link"}</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="p-6 pt-0 mt-auto border-t sm:border-t-0 flex flex-col gap-3">
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <Button
              className="w-full h-12 text-base"
              onClick={handleNativeShare}
              data-testid="share-more"
            >
              More sharing options
            </Button>
          )}
          <Button 
            variant="ghost" 
            className="w-full sm:hidden" 
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
