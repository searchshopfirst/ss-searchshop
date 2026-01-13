"use client";

/**
 * AdminPageWrapper - Simple wrapper for admin pages
 * 
 * Note: The sidebar navigation is now handled by the parent layout (app/admin/layout.tsx).
 * This component simply passes through children to maintain compatibility with existing pages.
 */
export function AdminPageWrapper({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
