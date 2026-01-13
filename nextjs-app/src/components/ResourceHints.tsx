"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const routePreloads: Record<string, string[]> = {
  "/": ["/rv/search", "/boat/search", "/cycle/search", "/atv/search", "/auto/search"],
  "/rv": ["/rv/search", "/rv/explore", "/rv/buyers-guide"],
  "/boat": ["/boat/search", "/boat/explore", "/boat/buyers-guide"],
  "/cycle": ["/cycle/search", "/cycle/explore", "/cycle/buyers-guide"],
  "/atv": ["/atv/search", "/atv/explore", "/atv/buyers-guide"],
  "/auto": ["/auto/search", "/auto/explore", "/auto/buyers-guide"],
  "/snowmobile": ["/snowmobile/search", "/snowmobile/explore", "/snowmobile/buyers-guide"],
};

const preloadedRoutes = new Set<string>();

function addPreloadLink(href: string) {
  if (preloadedRoutes.has(href)) return;
  preloadedRoutes.add(href);

  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = href;
  link.as = "document";
  document.head.appendChild(link);
}

export function ResourceHints() {
  const pathname = usePathname();

  useEffect(() => {
    const basePath = "/" + (pathname?.split("/").filter(Boolean)[0] || "");
    const routesToPreload = routePreloads[basePath] || routePreloads["/"];

    const timer = setTimeout(() => {
      routesToPreload?.forEach(addPreloadLink);
    }, 2000);

    return () => clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    if ("requestIdleCallback" in window) {
      (window as any).requestIdleCallback(() => {
        const defaultRoutes = ["/rv/search", "/boat/search", "/auto/search"];
        defaultRoutes.forEach(addPreloadLink);
      });
    }
  }, []);

  return null;
}

export function preloadRoute(href: string) {
  addPreloadLink(href);
}

export function preloadImage(src: string) {
  if (!src) return;
  
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = src;
  document.head.appendChild(link);
}

export function preloadCriticalImages(images: string[]) {
  images.slice(0, 4).forEach(preloadImage);
}
