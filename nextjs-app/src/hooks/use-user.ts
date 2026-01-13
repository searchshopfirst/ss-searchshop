"use client";

import { useQuery } from "@tanstack/react-query";

interface UserData {
  user?: {
    id: number;
    email: string;
    username?: string;
    role?: string;
    [key: string]: unknown;
  } | null;
}

export function useUser() {
  const { data, isLoading, error, refetch } = useQuery<UserData>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const response = await fetch("/api/auth/me", {
        credentials: "include",
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (!response.ok) throw new Error("Failed to fetch user");
      return response.json();
    },
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  return {
    user: data?.user,
    isLoading,
    error,
    isAuthenticated: !!data?.user,
    refetch,
  };
}
