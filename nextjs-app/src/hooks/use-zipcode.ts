"use client";

import { useQuery, useMutation } from "@tanstack/react-query";
import { useUser } from "./use-user";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface UseZipcodeReturn {
  savedZipcode: string | null;
  isLoading: boolean;
  saveZipcode: (zipcode: string) => Promise<void>;
}

export function useZipcode(): UseZipcodeReturn {
  const { user } = useUser();
  
  // Check for zipcode in URL params (for testing/bypassing modal)
  const getZipcodeFromUrl = () => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlZipcode = params.get('zipcode');
      if (urlZipcode && /^\d{5}$/.test(urlZipcode)) {
        // Save URL zipcode to localStorage for persistence
        localStorage.setItem('userZipCode', urlZipcode);
        return urlZipcode;
      }
    }
    return null;
  };
  
  // Get zipcode from local storage (no need to fetch from server - it's a client-side preference)
  const getStoredZipcode = (): { zipcode: string | null } => {
    if (typeof window !== 'undefined') {
      const urlZipcode = getZipcodeFromUrl();
      if (urlZipcode) return { zipcode: urlZipcode };
      
      const localZip = localStorage.getItem('userZipCode');
      return localZip ? { zipcode: localZip } : { zipcode: null };
    }
    return { zipcode: null };
  };
  
  // Use React Query for caching and reactivity, but don't make API calls for reading
  // The zipcode is purely a client-side preference stored in localStorage
  const { data, isLoading } = useQuery<{ zipcode: string | null }>({
    queryKey: ['/api/zipcode'],
    staleTime: Infinity, // Never refetch - we only write to this cache
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    queryFn: () => getStoredZipcode(), // Read from localStorage, not API
    initialData: getStoredZipcode,
  });

  const saveMutation = useMutation({
    mutationFn: async (zipcode: string) => {
      await apiRequest("POST", "/api/zipcode", { zipcode });
      return zipcode;
    },
    onSuccess: (zipcode) => {
      // Update the cache immediately
      queryClient.setQueryData(['/api/zipcode'], { zipcode });
      // Also save to localStorage for immediate availability
      localStorage.setItem('userZipCode', zipcode);
    },
  });

  const saveZipcode = async (zipcode: string) => {
    try {
      await saveMutation.mutateAsync(zipcode);
    } catch (error) {
      console.error("Error saving zipcode:", error);
      throw error;
    }
  };

  return {
    savedZipcode: data?.zipcode || null,
    isLoading,
    saveZipcode,
  };
}
