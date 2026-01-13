"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";

/**
 * Router Adapter for Legacy Migration
 * 
 * This module provides wouter-compatible hooks using next/navigation.
 * Use these hooks when migrating legacy pages to App Router to minimize code changes.
 * 
 * Usage:
 * - Replace `import { useLocation } from "wouter"` with `import { useLocation } from "@/lib/router-adapter"`
 * - Replace `import { useSearch } from "wouter"` with `import { useSearch } from "@/lib/router-adapter"`
 * - Replace `import { Link } from "wouter"` with `import Link from "next/link"`
 */

/**
 * Wouter-compatible useLocation hook
 * Returns [pathname, setLocation] tuple
 * 
 * @example
 * const [location, setLocation] = useLocation();
 * setLocation("/rv/search?q=test");
 */
export function useLocation(): [string, (to: string, options?: { replace?: boolean }) => void] {
  const router = useRouter();
  const pathname = usePathname();
  
  const setLocation = useCallback(
    (to: string, options?: { replace?: boolean }) => {
      if (options?.replace) {
        router.replace(to);
      } else {
        router.push(to);
      }
    },
    [router]
  );
  
  return [pathname, setLocation];
}

/**
 * Wouter-compatible useSearch hook
 * Returns the search string (without the leading ?)
 * 
 * @example
 * const search = useSearch();
 * const params = new URLSearchParams(search);
 */
export function useSearch(): string {
  const searchParams = useSearchParams();
  return searchParams.toString();
}

/**
 * Hook to get URL search params as an object
 * Convenience wrapper around useSearchParams
 * 
 * @example
 * const { q, vertical } = useSearchParamsObject();
 */
export function useSearchParamsObject(): Record<string, string> {
  const searchParams = useSearchParams();
  return useMemo(() => {
    const obj: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  }, [searchParams]);
}

/**
 * Hook to build URLs with search params
 * 
 * @example
 * const buildUrl = useBuildUrl();
 * const url = buildUrl("/rv/search", { q: "motorhome", zipcode: "90210" });
 */
export function useBuildUrl() {
  return useCallback((base: string, params: Record<string, string | undefined | null>) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        searchParams.set(key, value);
      }
    });
    const queryString = searchParams.toString();
    return queryString ? `${base}?${queryString}` : base;
  }, []);
}
