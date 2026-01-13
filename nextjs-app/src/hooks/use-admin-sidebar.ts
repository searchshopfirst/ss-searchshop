import { useState, useEffect } from "react";

const STORAGE_KEY = "admin-sidebar-collapsed";

export function useAdminSidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === "true";
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(collapsed));
  }, [collapsed]);

  const toggleCollapsed = () => setCollapsed(!collapsed);

  return { collapsed, setCollapsed, toggleCollapsed };
}
