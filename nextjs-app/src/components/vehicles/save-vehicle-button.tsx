"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Heart } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

const SAVED_VEHICLES_KEY = "savedVehicles";

export function getLocalSavedVehicles(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem(SAVED_VEHICLES_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export function saveVehicleLocally(vehicleId: string): void {
  if (typeof window === "undefined") return;
  const saved = getLocalSavedVehicles();
  if (!saved.includes(vehicleId)) {
    saved.push(vehicleId);
    localStorage.setItem(SAVED_VEHICLES_KEY, JSON.stringify(saved));
    window.dispatchEvent(new Event("savedVehiclesChanged"));
  }
}

export function removeVehicleLocally(vehicleId: string): void {
  if (typeof window === "undefined") return;
  const saved = getLocalSavedVehicles().filter(id => id !== vehicleId);
  localStorage.setItem(SAVED_VEHICLES_KEY, JSON.stringify(saved));
  window.dispatchEvent(new Event("savedVehiclesChanged"));
}

export function isVehicleSavedLocally(vehicleId: string): boolean {
  return getLocalSavedVehicles().includes(vehicleId);
}

interface SaveVehicleButtonProps {
  vehicleId: string;
  className?: string;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
}

export function SaveVehicleButton({
  vehicleId,
  className,
  variant = "outline",
  size = "default",
}: SaveVehicleButtonProps) {
  const { data: session } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isSaved, setIsSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const checkIfSaved = useCallback(async () => {
    if (session?.user) {
      try {
        const res = await fetch(`/api/user/saved-vehicles/check?vehicleId=${vehicleId}`);
        if (res.ok) {
          const data = await res.json();
          setIsSaved(data.isSaved);
        }
      } catch (error) {
        console.error("Error checking saved status:", error);
      }
    } else {
      setIsSaved(isVehicleSavedLocally(vehicleId));
    }
  }, [session, vehicleId]);

  useEffect(() => {
    checkIfSaved();
  }, [checkIfSaved]);

  useEffect(() => {
    const handleStorageChange = () => {
      if (!session?.user) {
        setIsSaved(isVehicleSavedLocally(vehicleId));
      }
    };
    window.addEventListener("savedVehiclesChanged", handleStorageChange);
    return () => window.removeEventListener("savedVehiclesChanged", handleStorageChange);
  }, [session, vehicleId]);

  const toggleSave = async () => {
    if (!session?.user) {
      if (isSaved) {
        removeVehicleLocally(vehicleId);
        setIsSaved(false);
        toast({
          title: "Removed from saved",
          description: "Vehicle removed from your saved list",
        });
      } else {
        saveVehicleLocally(vehicleId);
        setIsSaved(true);
        toast({
          title: "Vehicle saved",
          description: "Vehicle added to your saved list",
        });
      }
      queryClient.invalidateQueries({ queryKey: ["local-saved-vehicles"] });
      return;
    }

    setIsLoading(true);
    try {
      const method = isSaved ? "DELETE" : "POST";
      const res = await fetch("/api/user/saved-vehicles", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId }),
      });

      if (res.ok) {
        setIsSaved(!isSaved);
        queryClient.invalidateQueries({ queryKey: ["/api/account/saved-vehicles"] });
        queryClient.invalidateQueries({ queryKey: ["/api/user/saved-vehicles"] });
        toast({
          title: isSaved ? "Removed from saved" : "Vehicle saved",
          description: isSaved
            ? "Vehicle removed from your saved list"
            : "Vehicle added to your saved list",
        });
      } else {
        throw new Error("Failed to update");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update saved status",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={toggleSave}
      disabled={isLoading}
      data-testid="button-save-vehicle"
    >
      <Heart
        className={`h-4 w-4 ${size !== "icon" ? "mr-2" : ""} ${
          isSaved ? "fill-current text-red-500" : ""
        }`}
      />
      {size !== "icon" && (isSaved ? "Saved" : "Save Vehicle")}
    </Button>
  );
}
