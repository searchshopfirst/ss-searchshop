"use client";

import { useEffect } from 'react';

export function useImagePreload(imageUrls: string[]) {
  useEffect(() => {
    const preloadImages = imageUrls.slice(0, 4);
    
    preloadImages.forEach((url) => {
      if (!url) return;
      
      const existingLink = document.querySelector(`link[href="${url}"]`);
      if (existingLink) return;
      
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = url;
      link.fetchPriority = 'high';
      document.head.appendChild(link);
    });
    
    return () => {
      preloadImages.forEach((url) => {
        if (!url) return;
        const link = document.querySelector(`link[href="${url}"]`);
        if (link) {
          document.head.removeChild(link);
        }
      });
    };
  }, [imageUrls]);
}

export function preloadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
}
