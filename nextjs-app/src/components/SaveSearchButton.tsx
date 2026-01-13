import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, BellOff, Check, UserCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ToastAction } from "@/components/ui/toast";
import { useSignupPrompt } from "@/contexts/signup-prompt-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUser } from "@/hooks/use-user";
import type { Filters } from "@/types/filters";

const saveSearchSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name must be less than 100 characters"),
  notificationFrequency: z.enum(["instant", "daily", "weekly", "never"]),
});

type SaveSearchFormData = z.infer<typeof saveSearchSchema>;

interface SaveSearchButtonProps {
  filters: Filters;
}

export default function SaveSearchButton({ filters }: SaveSearchButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  // Check if user is logged in
  const { user, isLoading } = useUser();
  const { openSignupPrompt } = useSignupPrompt();

  const form = useForm<SaveSearchFormData>({
    resolver: zodResolver(saveSearchSchema),
    defaultValues: {
      name: "",
      notificationFrequency: "daily",
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: SaveSearchFormData) => {
      return await apiRequest("POST", "/api/saved-searches", {
        name: data.name,
        searchCriteria: filters,
        notificationFrequency: data.notificationFrequency,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-searches'] });
      setIsSaved(true);
      toast({
        title: "Search saved!",
        description: "You'll receive notifications when new matches are found.",
      });
      setIsOpen(false);
      form.reset();
      
      // Reset saved state after 3 seconds
      setTimeout(() => setIsSaved(false), 3000);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to save search",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSaveSearch = () => {
    if (!user) {
      openSignupPrompt('save_search');
      return;
    }
    setIsOpen(true);
  };

  const onSubmit = (data: SaveSearchFormData) => {
    saveMutation.mutate(data);
  };

  return (
    <>
      <Button
        variant={isSaved ? "default" : "outline"}
        onClick={handleSaveSearch}
        disabled={saveMutation.isPending}
        className="flex items-center gap-2"
        data-testid="button-save-search"
      >
        {isSaved ? (
          <>
            <Check className="w-4 h-4" />
            Saved
          </>
        ) : (
          <>
            <Bell className="w-4 h-4" />
            Save Search
          </>
        )}
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent 
          data-testid="dialog-save-search"
          className="sm:max-w-md max-h-[100dvh] h-full sm:h-auto sm:max-h-[85vh] rounded-none sm:rounded-lg"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Save This Search</DialogTitle>
            <DialogDescription>
              Get notified when new RVs match your search criteria. We'll send you email alerts based on your preferences.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Search Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Class A Motorhomes under $100k"
                        {...field}
                        data-testid="input-search-name"
                      />
                    </FormControl>
                    <FormDescription>
                      Give your search a descriptive name
                    </FormDescription>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notificationFrequency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Notifications</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-notification-frequency">
                          <SelectValue placeholder="Select frequency" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="instant">
                          Instant - As soon as new matches appear
                        </SelectItem>
                        <SelectItem value="daily">
                          Daily - Once per day digest
                        </SelectItem>
                        <SelectItem value="weekly">
                          Weekly - Once per week digest
                        </SelectItem>
                        <SelectItem value="never">
                          Never - Save search without notifications
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      How often do you want to receive email alerts?
                    </FormDescription>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  data-testid="button-cancel-save"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saveMutation.isPending}
                  data-testid="button-confirm-save"
                >
                  {saveMutation.isPending ? "Saving..." : "Save Search"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
