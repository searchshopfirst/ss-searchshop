import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, addDays, startOfDay, parse } from "date-fns";
import { Calendar, Clock, Video, User, Mail, Phone, MessageSquare, Check, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/use-media-query";

interface AppointmentBookingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dealerId: string;
  dealerName: string;
  vehicleId?: string;
  vehicleTitle?: string;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

export function AppointmentBookingModal({
  open,
  onOpenChange,
  dealerId,
  dealerName,
  vehicleId,
  vehicleTitle,
}: AppointmentBookingModalProps) {
  const { toast } = useToast();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [step, setStep] = useState<"date" | "time" | "details" | "confirm">("date");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState<string | undefined>();
  const [formData, setFormData] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    customerNotes: "",
  });
  const [bookingResult, setBookingResult] = useState<{
    meetingLink: string;
    appointmentDate: Date;
  } | null>(null);

  const dateStr = selectedDate ? format(selectedDate, "yyyy-MM-dd") : "";

  const { data: slotsData, isLoading: slotsLoading } = useQuery<{ slots: TimeSlot[] }>({
    queryKey: ["/api/dealers", dealerId, "available-slots", dateStr],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${dealerId}/available-slots?date=${dateStr}`);
      if (!res.ok) throw new Error("Failed to fetch slots");
      return res.json();
    },
    enabled: !!selectedDate,
  });

  const bookMutation = useMutation({
    mutationFn: async (data: typeof formData & { appointmentDate: string }) => {
      return apiRequest("POST", "/api/appointments", {
        dealerId,
        vehicleId,
        ...data,
      });
    },
    onSuccess: (data: any) => {
      setBookingResult({
        meetingLink: data.meetingLink,
        appointmentDate: new Date(data.appointment.appointmentDate),
      });
      setStep("confirm");
      toast({
        title: "Appointment Booked!",
        description: "Check your email for confirmation details.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Booking Failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedTime(undefined);
    if (date) setStep("time");
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
    setStep("details");
  };

  const handleSubmit = () => {
    if (!selectedDate || !selectedTime) return;
    
    const [hours, minutes] = selectedTime.split(":").map(Number);
    const appointmentDate = new Date(selectedDate);
    appointmentDate.setHours(hours, minutes, 0, 0);
    
    bookMutation.mutate({
      ...formData,
      appointmentDate: appointmentDate.toISOString(),
    });
  };

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => {
      setStep("date");
      setSelectedDate(undefined);
      setSelectedTime(undefined);
      setFormData({ customerName: "", customerEmail: "", customerPhone: "", customerNotes: "" });
      setBookingResult(null);
    }, 300);
  };

  const minDate = addDays(new Date(), 1);
  const maxDate = addDays(new Date(), 30);

  const availableSlots = slotsData?.slots?.filter(s => s.available) || [];

  const content = (
    <>
      {step === "date" && (
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground mb-2 text-center">
            Select a date for your video call:
          </div>
          <CalendarComponent
            mode="single"
            selected={selectedDate}
            onSelect={handleDateSelect}
            disabled={(date) => 
              date < minDate || 
              date > maxDate || 
              date.getDay() === 0
            }
            className={cn(
              "rounded-xl border-0 p-0 w-full",
              "[&_.rdp-months]:w-full",
              "[&_.rdp-month]:w-full",
              "[&_.rdp-table]:w-full",
              "[&_.rdp-head_cell]:text-muted-foreground [&_.rdp-head_cell]:font-medium [&_.rdp-head_cell]:text-sm",
              "[&_.rdp-cell]:p-0.5",
              "[&_.rdp-day]:h-12 [&_.rdp-day]:w-full [&_.rdp-day]:text-base [&_.rdp-day]:font-medium",
              "[&_.rdp-day]:rounded-xl [&_.rdp-day]:transition-all",
              "[&_.rdp-day_selected]:bg-primary [&_.rdp-day_selected]:text-primary-foreground",
              "[&_.rdp-day_selected]:shadow-md",
              "[&_.rdp-day_today]:bg-primary/10 [&_.rdp-day_today]:text-primary [&_.rdp-day_today]:font-bold",
              "[&_.rdp-day_disabled]:text-muted-foreground/30",
              "[&_.rdp-day:not(.rdp-day_disabled):not(.rdp-day_selected):hover]:bg-muted",
              "[&_.rdp-nav_button]:h-10 [&_.rdp-nav_button]:w-10 [&_.rdp-nav_button]:rounded-xl",
              "[&_.rdp-caption]:px-2 [&_.rdp-caption]:py-3",
              "[&_.rdp-caption_label]:text-lg [&_.rdp-caption_label]:font-bold"
            )}
            data-testid="appointment-calendar"
          />
        </div>
      )}

      {step === "time" && selectedDate && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <Button variant="ghost" size="sm" onClick={() => setStep("date")} data-testid="button-back-to-date">
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <div className="flex items-center gap-2 bg-primary/10 px-3 py-1.5 rounded-full">
              <Calendar className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">
                {format(selectedDate, "EEE, MMM d")}
              </span>
            </div>
          </div>
          
          <div className="text-sm text-muted-foreground text-center mb-2">
            Select an available time slot
          </div>
          
          {slotsLoading ? (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span className="text-muted-foreground text-sm">Loading available times...</span>
            </div>
          ) : availableSlots.length === 0 ? (
            <div className="text-center py-8 px-4 bg-muted/30 rounded-lg">
              <Clock className="h-10 w-10 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-muted-foreground font-medium">No available times</p>
              <p className="text-sm text-muted-foreground/70 mt-1">Please select another date</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 max-h-[280px] overflow-y-auto p-1">
              {availableSlots.map((slot) => {
                const isSelected = selectedTime === slot.time;
                return (
                  <Button
                    key={slot.time}
                    variant={isSelected ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleTimeSelect(slot.time)}
                    className={cn(
                      "h-11 font-medium transition-all",
                      isSelected && "ring-2 ring-primary ring-offset-2",
                      !isSelected && "hover:border-primary hover:text-primary"
                    )}
                    data-testid={`time-slot-${slot.time}`}
                  >
                    <Clock className="h-3.5 w-3.5 mr-1.5 opacity-70" />
                    {slot.time}
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {step === "details" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-2">
            <Button variant="ghost" size="sm" onClick={() => setStep("time")} data-testid="button-back-to-time">
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <div className="flex items-center gap-2 bg-primary/10 px-3 py-1.5 rounded-full">
              <Video className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">
                {selectedDate && format(selectedDate, "MMM d")} at {selectedTime}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-2 text-sm font-medium">
                <User className="h-4 w-4 text-muted-foreground" /> Your Name
              </Label>
              <Input
                id="name"
                value={formData.customerName}
                onChange={(e) => setFormData(d => ({ ...d, customerName: e.target.value }))}
                placeholder="John Smith"
                className="h-11"
                data-testid="input-appointment-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2 text-sm font-medium">
                <Mail className="h-4 w-4 text-muted-foreground" /> Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.customerEmail}
                onChange={(e) => setFormData(d => ({ ...d, customerEmail: e.target.value }))}
                placeholder="john@example.com"
                className="h-11"
                data-testid="input-appointment-email"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone" className="flex items-center gap-2 text-sm font-medium">
                <Phone className="h-4 w-4 text-muted-foreground" /> Phone <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Input
                id="phone"
                type="tel"
                value={formData.customerPhone}
                onChange={(e) => setFormData(d => ({ ...d, customerPhone: e.target.value }))}
                placeholder="(555) 123-4567"
                className="h-11"
                data-testid="input-appointment-phone"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="flex items-center gap-2 text-sm font-medium">
                <MessageSquare className="h-4 w-4 text-muted-foreground" /> Discussion Topics <span className="text-muted-foreground font-normal">(optional)</span>
              </Label>
              <Textarea
                id="notes"
                value={formData.customerNotes}
                onChange={(e) => setFormData(d => ({ ...d, customerNotes: e.target.value }))}
                placeholder="Questions about the vehicle, financing options, trade-in value, etc."
                className="min-h-[80px] resize-none"
                data-testid="input-appointment-notes"
              />
            </div>
          </div>

          <Button
            onClick={handleSubmit}
            disabled={!formData.customerName || !formData.customerEmail || bookMutation.isPending}
            className="w-full h-11 mt-2"
            data-testid="button-book-appointment"
          >
            {bookMutation.isPending ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                Booking...
              </>
            ) : (
              <>
                <Video className="h-4 w-4 mr-2" />
                Confirm Video Call
              </>
            )}
          </Button>
        </div>
      )}

      {step === "confirm" && bookingResult && (
        <div className="space-y-4 text-center py-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
            <Check className="h-6 w-6 text-green-600 dark:text-green-400" />
          </div>
          
          <div>
            <h3 className="font-semibold text-lg">Appointment Confirmed!</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {format(bookingResult.appointmentDate, "EEEE, MMMM d 'at' h:mm a")}
            </p>
          </div>

          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <p className="text-sm font-medium">Your Video Call Link:</p>
            <a
              href={bookingResult.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline text-sm break-all"
              data-testid="link-meeting"
            >
              {bookingResult.meetingLink}
            </a>
            <p className="text-xs text-muted-foreground">
              Click to join at your scheduled time
            </p>
          </div>

          <Button onClick={handleClose} className="w-full" data-testid="button-done">
            Done
          </Button>
        </div>
      )}
    </>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="h-5 w-5 text-primary" />
              Schedule Video Call
            </DialogTitle>
            <DialogDescription>
              Book a virtual appointment with {dealerName}
              {vehicleTitle && <span className="block text-xs mt-1">Regarding: {vehicleTitle}</span>}
            </DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={handleClose}>
      <DrawerContent className="px-4 pb-6 max-h-[90vh]">
        <DrawerHeader className="pb-2">
          <DrawerTitle className="flex items-center gap-2 justify-center text-lg">
            <Video className="h-5 w-5 text-primary" />
            Schedule Video Call
          </DrawerTitle>
          <DrawerDescription className="text-center text-sm">
            Book a virtual appointment with {dealerName}
            {vehicleTitle && <span className="block text-xs mt-1">Regarding: {vehicleTitle}</span>}
          </DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-2">
          {content}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
