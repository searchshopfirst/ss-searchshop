"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Bookmark } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SaveSearchButtonProps {
  vertical: string;
  searchCriteria: Record<string, any>;
}

export function SaveSearchButton({ vertical, searchCriteria }: SaveSearchButtonProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen && !session?.user) {
      router.push(`/login?callbackUrl=${window.location.pathname}${window.location.search}`);
      return;
    }
    setOpen(newOpen);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({
        title: "Name required",
        description: "Please enter a name for this search",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/user/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          vertical,
          searchCriteria,
          notifyEmail,
        }),
      });

      if (res.ok) {
        toast({
          title: "Search saved",
          description: notifyEmail
            ? "You'll receive email alerts for new matches"
            : "Access this search from your dashboard",
        });
        setOpen(false);
        setName("");
        setNotifyEmail(false);
      } else {
        throw new Error("Failed to save");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save search",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-save-search">
          <Bookmark className="h-4 w-4 mr-2" />
          Save Search
        </Button>
      </DialogTrigger>
      <DialogContent 
        className="sm:max-w-md max-h-[100dvh] h-full sm:h-auto sm:max-h-[85vh] rounded-none sm:rounded-lg"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Save This Search</DialogTitle>
          <DialogDescription>
            Save your current search filters to quickly access them later or receive email
            alerts when new vehicles match.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="search-name">Search Name</Label>
            <Input
              id="search-name"
              placeholder="e.g., Family RVs under $50k"
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="input-search-name"
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="email-alerts">Email Alerts</Label>
              <p className="text-sm text-muted-foreground">
                Get notified when new vehicles match
              </p>
            </div>
            <Switch
              id="email-alerts"
              checked={notifyEmail}
              onCheckedChange={setNotifyEmail}
              data-testid="switch-email-alerts"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading} data-testid="button-confirm-save">
            {isLoading ? "Saving..." : "Save Search"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
