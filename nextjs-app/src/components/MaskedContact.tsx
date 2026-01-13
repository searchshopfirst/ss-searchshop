import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Phone, Mail, Eye, EyeOff, Lock } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { maskPhoneNumber, maskEmailAddress } from "@/lib/utils/contact-masking";

interface MaskedContactProps {
  dealerId: string;
  dealerName: string;
  phone?: string;
  email?: string;
  maskPhone?: boolean;
  maskEmail?: boolean;
}

export default function MaskedContact({ 
  dealerId, 
  dealerName, 
  phone, 
  email, 
  maskPhone = true, 
  maskEmail = true 
}: MaskedContactProps) {
  const [showPhoneDialog, setShowPhoneDialog] = useState(false);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [revealedPhone, setRevealedPhone] = useState(false);
  const [revealedEmail, setRevealedEmail] = useState(false);
  const { toast } = useToast();

  // Check for existing unlocks on mount
  const { data: existingUnlocks } = useQuery<{ unlocks: Array<{ contactType: string }> }>({
    queryKey: ["/api/contact-unlock", dealerId],
    enabled: !!dealerId,
  });

  // Set initial revealed state based on existing unlocks
  useEffect(() => {
    if (existingUnlocks?.unlocks) {
      const hasPhoneUnlock = existingUnlocks.unlocks.some(u => u.contactType === "phone");
      const hasEmailUnlock = existingUnlocks.unlocks.some(u => u.contactType === "email");
      
      if (hasPhoneUnlock) setRevealedPhone(true);
      if (hasEmailUnlock) setRevealedEmail(true);
    }
  }, [existingUnlocks]);

  const unlockMutation = useMutation({
    mutationFn: async (contactType: string) => {
      return await apiRequest("POST", "/api/contact-unlock", {
        dealerId,
        contactType,
      });
    },
    onSuccess: () => {
      toast({
        title: "Contact information revealed",
        description: "You can now see the full contact details.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to reveal contact information. Please try again.",
      });
    },
  });

  const handleRevealPhone = async () => {
    await unlockMutation.mutateAsync("phone");
    setRevealedPhone(true);
    setShowPhoneDialog(false);
  };

  const handleRevealEmail = async () => {
    await unlockMutation.mutateAsync("email");
    setRevealedEmail(true);
    setShowEmailDialog(false);
  };

  const isPhoneMasked = maskPhone && !revealedPhone;
  const isEmailMasked = maskEmail && !revealedEmail;
  const displayPhone = phone && isPhoneMasked ? maskPhoneNumber(phone) : phone;
  const displayEmail = email && isEmailMasked ? maskEmailAddress(email) : email;

  return (
    <div className="space-y-2">
      {phone && (
        <div className="flex items-center gap-2">
          {isPhoneMasked ? (
            <>
              <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="text-sm text-muted-foreground" data-testid={`text-phone-${dealerId}`}>
                {displayPhone}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPhoneDialog(true)}
                data-testid={`button-reveal-phone-${dealerId}`}
                className="ml-auto"
              >
                <Eye className="w-4 h-4 mr-1" />
                Reveal
              </Button>
            </>
          ) : (
            <a 
              href={`tel:${phone}`}
              className="text-primary flex items-center gap-2 hover-elevate active-elevate-2 rounded px-2 py-1 -mx-2 flex-1"
              data-testid={`link-phone-${dealerId}`}
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>{phone}</span>
            </a>
          )}
        </div>
      )}

      {email && (
        <div className="flex items-center gap-2">
          {isEmailMasked ? (
            <>
              <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="text-sm text-muted-foreground break-all" data-testid={`text-email-${dealerId}`}>
                {displayEmail}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowEmailDialog(true)}
                data-testid={`button-reveal-email-${dealerId}`}
                className="ml-auto"
              >
                <Eye className="w-4 h-4 mr-1" />
                Reveal
              </Button>
            </>
          ) : (
            <a 
              href={`mailto:${email}`}
              className="text-primary flex items-center gap-2 hover-elevate active-elevate-2 rounded px-2 py-1 -mx-2 flex-1"
              data-testid={`link-email-${dealerId}`}
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span className="truncate">{email}</span>
            </a>
          )}
        </div>
      )}

      {/* Reveal Phone Dialog */}
      <Dialog open={showPhoneDialog} onOpenChange={setShowPhoneDialog}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-lg" data-testid={`dialog-reveal-phone-${dealerId}`}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Reveal Phone Number
            </DialogTitle>
            <DialogDescription>
              Revealing this dealer's phone number will be tracked for analytics and dealer billing purposes.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-2">
              Dealer: <span className="font-medium text-foreground">{dealerName}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Current: <span className="font-medium text-foreground">{displayPhone}</span>
            </p>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowPhoneDialog(false)}
              data-testid={`button-cancel-reveal-phone-${dealerId}`}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleRevealPhone}
              disabled={unlockMutation.isPending}
              data-testid={`button-confirm-reveal-phone-${dealerId}`}
            >
              {unlockMutation.isPending ? (
                <>
                  <EyeOff className="w-4 h-4 mr-2" />
                  Revealing...
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 mr-2" />
                  Reveal Phone Number
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reveal Email Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-lg" data-testid={`dialog-reveal-email-${dealerId}`}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Reveal Email Address
            </DialogTitle>
            <DialogDescription>
              Revealing this dealer's email address will be tracked for analytics and dealer billing purposes.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-2">
              Dealer: <span className="font-medium text-foreground">{dealerName}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Current: <span className="font-medium text-foreground">{displayEmail}</span>
            </p>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowEmailDialog(false)}
              data-testid={`button-cancel-reveal-email-${dealerId}`}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleRevealEmail}
              disabled={unlockMutation.isPending}
              data-testid={`button-confirm-reveal-email-${dealerId}`}
            >
              {unlockMutation.isPending ? (
                <>
                  <EyeOff className="w-4 h-4 mr-2" />
                  Revealing...
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 mr-2" />
                  Reveal Email Address
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
