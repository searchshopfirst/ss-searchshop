import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { MessageCircle, MessageSquare, Send, Loader2, X, Check, User, Mail, Phone } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface ContactDealerModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'chat' | 'text';
  dealerName: string;
  dealerPhone?: string;
  vehicleTitle: string;
  vehicleId: string;
}

interface ContactFormData {
  name: string;
  email: string;
  phone: string;
  message: string;
}

export function ContactDealerModal({
  isOpen,
  onClose,
  mode,
  dealerName,
  dealerPhone,
  vehicleTitle,
  vehicleId,
}: ContactDealerModalProps) {
  const { toast } = useToast();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [formData, setFormData] = useState<ContactFormData>({
    name: "",
    email: "",
    phone: "",
    message: mode === 'chat' 
      ? `Hi, I'm interested in the ${vehicleTitle}. Is it still available?`
      : `Hi, I saw the ${vehicleTitle} and would like more information. Please text me back.`,
  });

  const submitMutation = useMutation({
    mutationFn: async (data: ContactFormData) => {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          vehicleId,
          contactMethod: mode,
          source: 'vehicle_detail',
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send message');
      }
      return response.json();
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Message Sent!",
        description: `The dealer will ${mode === 'text' ? 'text' : 'respond to'} you shortly.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Send",
        description: error.message || "Please try again or call the dealer directly.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }
    if (mode === 'text' && !formData.phone) {
      toast({
        title: "Phone Required",
        description: "Please provide your phone number for text messages.",
        variant: "destructive",
      });
      return;
    }
    submitMutation.mutate(formData);
  };

  const handleClose = () => {
    setIsSubmitted(false);
    setFormData({
      name: "",
      email: "",
      phone: "",
      message: mode === 'chat' 
        ? `Hi, I'm interested in the ${vehicleTitle}. Is it still available?`
        : `Hi, I saw the ${vehicleTitle} and would like more information. Please text me back.`,
    });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md w-[calc(100%-2rem)]" data-testid="modal-contact-dealer">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === 'chat' ? (
              <MessageCircle className="h-5 w-5 text-primary" />
            ) : (
              <MessageSquare className="h-5 w-5 text-primary" />
            )}
            {mode === 'chat' ? 'Chat with Dealer' : 'Text the Dealer'}
          </DialogTitle>
          <DialogDescription>
            {mode === 'chat' 
              ? `Send a message to ${dealerName} about this vehicle`
              : `Request a text message from ${dealerName}`
            }
          </DialogDescription>
        </DialogHeader>

        {isSubmitted ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <Check className="h-8 w-8 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">Message Sent!</h3>
              <p className="text-muted-foreground text-sm mt-1">
                {mode === 'text' 
                  ? `${dealerName} will text you shortly.`
                  : `${dealerName} will respond to your message soon.`
                }
              </p>
            </div>
            {dealerPhone && (
              <p className="text-sm text-muted-foreground">
                Or call directly: <a href={`tel:${dealerPhone}`} className="text-primary hover:underline">{dealerPhone}</a>
              </p>
            )}
            <Button onClick={handleClose} className="mt-4" data-testid="button-close-success">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="contact-name">Name *</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="contact-name"
                  placeholder="Your name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="pl-10"
                  required
                  data-testid="input-contact-name"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact-email">Email *</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="contact-email"
                  type="email"
                  placeholder="your@email.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="pl-10"
                  required
                  data-testid="input-contact-email"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact-phone">
                Phone {mode === 'text' ? '*' : '(optional)'}
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="contact-phone"
                  type="tel"
                  placeholder="(555) 123-4567"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="pl-10"
                  required={mode === 'text'}
                  data-testid="input-contact-phone"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact-message">Message *</Label>
              <Textarea
                id="contact-message"
                placeholder="Your message..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                rows={3}
                required
                data-testid="input-contact-message"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                className="flex-1"
                data-testid="button-cancel-contact"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitMutation.isPending}
                className="flex-1"
                data-testid="button-send-message"
              >
                {submitMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Send
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default ContactDealerModal;
