"use client";

/**
 * Wouter compatibility shim for Next.js
 * This module provides the same API as wouter but uses Next.js navigation under the hood.
 * This allows legacy components that use wouter to work in the Next.js environment.
 */

import { useCallback, useMemo } from "react";
import { useRouter, usePathname, useSearchParams, useParams as useNextParams } from "next/navigation";
import NextLink from "next/link";

// useLocation hook - returns [pathname, navigate]
export function useLocation(): [string, (to: string, options?: { replace?: boolean }) => void] {
  const router = useRouter();
  const pathname = usePathname();
  
  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    if (options?.replace) {
      router.replace(to);
    } else {
      router.push(to);
    }
  }, [router]);
  
  return [pathname, navigate];
}

// useParams hook - returns route parameters
export function useParams<T extends Record<string, string> = Record<string, string>>(): T {
  const params = useNextParams();
  return params as T;
}

// useRoute hook - checks if current path matches a pattern and returns params
export function useRoute<T extends Record<string, string> = Record<string, string>>(
  pattern: string
): [boolean, T | null] {
  const pathname = usePathname();
  const params = useNextParams();
  
  // Simple pattern matching - convert wouter patterns to regex
  const regexPattern = pattern
    .replace(/:[^/]+/g, '([^/]+)')
    .replace(/\*/g, '.*');
  
  const regex = new RegExp(`^${regexPattern}$`);
  const match = pathname.match(regex);
  
  if (match) {
    return [true, params as T];
  }
  
  return [false, null];
}

// useSearch hook - returns search params string
export function useSearch(): string {
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  return searchString ? `?${searchString}` : "";
}

// Link component - wraps Next.js Link
interface LinkProps {
  href: string;
  to?: string;
  children: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
  replace?: boolean;
  [key: string]: any;
}

export function Link({ href, to, children, className, onClick, replace, ...rest }: LinkProps) {
  const finalHref = to || href;
  
  return (
    <NextLink 
      href={finalHref} 
      className={className} 
      onClick={onClick}
      replace={replace}
      {...rest}
    >
      {children}
    </NextLink>
  );
}

// Redirect component
interface RedirectProps {
  to: string;
  replace?: boolean;
}

export function Redirect({ to, replace = true }: RedirectProps) {
  const router = useRouter();
  
  // Use useEffect to handle redirect on client side
  if (typeof window !== 'undefined') {
    if (replace) {
      router.replace(to);
    } else {
      router.push(to);
    }
  }
  
  return null;
}

// Router and Route components (for compatibility, but typically not needed in Next.js)
export function Router({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function Route({ path, component: Component }: { path: string; component: React.ComponentType }) {
  const [match] = useRoute(path);
  return match ? <Component /> : null;
}

// Switch component
export function Switch({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

// Default export for compatibility
export default {
  useLocation,
  useParams,
  useRoute,
  useSearch,
  Link,
  Redirect,
  Router,
  Route,
  Switch,
};
