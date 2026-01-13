"use client";

import { usePathname } from "next/navigation";
import { memo } from "react";
import Header from "@/components/Header";

const ADMIN_PATHS = ['/admin'];

function AppHeaderContent() {
  const pathname = usePathname();
  
  const isAdminRoute = ADMIN_PATHS.some(path => pathname?.startsWith(path));
  
  if (isAdminRoute) {
    return null;
  }
  
  return <Header />;
}

export const AppHeader = memo(AppHeaderContent);
export default AppHeader;
