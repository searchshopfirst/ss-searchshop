/**
 * SEO Head Component
 * 
 * Manages SEO meta tags, structured data, and Open Graph tags
 * for vertical-specific pages
 */

import { useEffect } from 'react';
import type { VerticalConfig } from '@/config/verticals';

interface SEOHeadProps {
  // Basic meta
  title: string;
  description: string;
  keywords?: string[];
  
  // Open Graph
  ogType?: 'website' | 'article' | 'product';
  ogImage?: string;
  
  // Canonical URL
  canonical?: string;
  
  // Structured Data (JSON-LD)
  structuredData?: Record<string, any>;
  
  // Vertical context (optional)
  vertical?: VerticalConfig;
}

export default function SEOHead({
  title,
  description,
  keywords = [],
  ogType = 'website',
  ogImage,
  canonical,
  structuredData,
  vertical,
}: SEOHeadProps) {
  useEffect(() => {
    // Set document title
    document.title = title;
    
    // Set or update meta tags
    const setMetaTag = (name: string, content: string, isProperty = false) => {
      const attribute = isProperty ? 'property' : 'name';
      let element = document.querySelector(`meta[${attribute}="${name}"]`) as HTMLMetaElement;
      
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }
      
      element.content = content;
    };
    
    // Basic meta tags
    setMetaTag('description', description);
    if (keywords.length > 0) {
      setMetaTag('keywords', keywords.join(', '));
    }
    
    // Open Graph tags
    setMetaTag('og:title', title, true);
    setMetaTag('og:description', description, true);
    setMetaTag('og:type', ogType, true);
    
    if (ogImage) {
      setMetaTag('og:image', ogImage, true);
    }
    
    // Twitter Card tags
    setMetaTag('twitter:card', 'summary_large_image');
    setMetaTag('twitter:title', title);
    setMetaTag('twitter:description', description);
    if (ogImage) {
      setMetaTag('twitter:image', ogImage);
    }
    
    // Canonical URL
    if (canonical) {
      let linkElement = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
      if (!linkElement) {
        linkElement = document.createElement('link');
        linkElement.rel = 'canonical';
        document.head.appendChild(linkElement);
      }
      linkElement.href = canonical;
    }
    
    // Structured Data (JSON-LD)
    if (structuredData) {
      let scriptElement = document.querySelector('script[type="application/ld+json"]') as HTMLScriptElement;
      if (!scriptElement) {
        scriptElement = document.createElement('script');
        scriptElement.type = 'application/ld+json';
        document.head.appendChild(scriptElement);
      }
      scriptElement.textContent = JSON.stringify(structuredData);
    }
    
    // Cleanup function
    return () => {
      // We don't remove meta tags on unmount because they should be replaced
      // by the next page's SEOHead component
    };
  }, [title, description, keywords, ogType, ogImage, canonical, structuredData]);
  
  return null; // This component doesn't render anything
}

/**
 * Helper function to generate vehicle structured data
 */
export function generateVehicleStructuredData(vehicle: {
  id: string;
  year?: number;
  make?: string;
  model?: string;
  price?: number;
  images?: string[];
  description?: string;
  vin?: string;
  mileage?: number;
  condition?: string;
  vertical: string;
}) {
  const baseUrl = window.location.origin;
  
  return {
    '@context': 'https://schema.org',
    '@type': 'Vehicle',
    name: `${vehicle.year || ''} ${vehicle.make || ''} ${vehicle.model || ''}`.trim(),
    vehicleIdentificationNumber: vehicle.vin,
    mileageFromOdometer: vehicle.mileage ? {
      '@type': 'QuantitativeValue',
      value: vehicle.mileage,
      unitCode: 'SMI', // statute mile
    } : undefined,
    vehicleConfiguration: vehicle.vertical.toUpperCase(),
    itemCondition: vehicle.condition === 'new' 
      ? 'https://schema.org/NewCondition' 
      : 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer',
      price: vehicle.price,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${baseUrl}/${vehicle.vertical}/vehicle/${vehicle.id}`,
    },
    image: vehicle.images && vehicle.images.length > 0 ? vehicle.images[0] : undefined,
    description: vehicle.description,
  };
}

/**
 * Helper function to generate breadcrumb structured data
 */
export function generateBreadcrumbStructuredData(breadcrumbs: Array<{ name: string; url: string }>) {
  const baseUrl = window.location.origin;
  
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: `${baseUrl}${crumb.url}`,
    })),
  };
}
