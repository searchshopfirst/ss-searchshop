import { useEffect } from 'react';

// Helper to inject structured data script
function injectStructuredData(id: string, data: Record<string, any>) {
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.id = id;
  
  const cleanData = JSON.parse(JSON.stringify(data));
  script.textContent = JSON.stringify(cleanData);
  
  const existingScript = document.getElementById(id);
  if (existingScript) {
    existingScript.remove();
  }
  
  document.head.appendChild(script);
}

function removeStructuredData(id: string) {
  const script = document.getElementById(id);
  if (script) {
    script.remove();
  }
}

interface VehicleStructuredDataProps {
  vehicle: {
    id: string;
    title: string;
    year?: number | null;
    make?: string | null;
    model?: string | null;
    condition?: string | null;
    advertisedPrice?: number | string | null;
    mileage?: number | null;
    description?: string | null;
    imageUrls?: string[] | null;
    vin?: string | null;
    exteriorColor?: string | null;
    fuelType?: string | null;
    transmission?: string | null;
    dealerName?: string | null;
    city?: string | null;
    state?: string | null;
  };
  url: string;
}

export function VehicleStructuredData({ vehicle, url }: VehicleStructuredDataProps) {
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = `structured-data-${vehicle.id}`;
    
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "Vehicle",
      "name": vehicle.title,
      "url": url,
      "image": vehicle.imageUrls?.[0] || undefined,
      "description": vehicle.description || `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
      "brand": vehicle.make ? {
        "@type": "Brand",
        "name": vehicle.make
      } : undefined,
      "model": vehicle.model || undefined,
      "modelDate": vehicle.year?.toString() || undefined,
      "vehicleIdentificationNumber": vehicle.vin || undefined,
      "color": vehicle.exteriorColor || undefined,
      "fuelType": vehicle.fuelType || undefined,
      "vehicleTransmission": vehicle.transmission || undefined,
      "mileageFromOdometer": vehicle.mileage ? {
        "@type": "QuantitativeValue",
        "value": vehicle.mileage,
        "unitCode": "SMI"
      } : undefined,
      "itemCondition": vehicle.condition === 'new' 
        ? "https://schema.org/NewCondition" 
        : "https://schema.org/UsedCondition",
      "offers": vehicle.advertisedPrice ? {
        "@type": "Offer",
        "price": typeof vehicle.advertisedPrice === 'string' 
          ? parseFloat(vehicle.advertisedPrice) 
          : vehicle.advertisedPrice,
        "priceCurrency": "USD",
        "availability": "https://schema.org/InStock",
        "seller": vehicle.dealerName ? {
          "@type": "AutoDealer",
          "name": vehicle.dealerName,
          "address": vehicle.city && vehicle.state ? {
            "@type": "PostalAddress",
            "addressLocality": vehicle.city,
            "addressRegion": vehicle.state
          } : undefined
        } : undefined
      } : undefined
    };

    const cleanData = JSON.parse(JSON.stringify(structuredData));
    script.textContent = JSON.stringify(cleanData);
    
    const existingScript = document.getElementById(`structured-data-${vehicle.id}`);
    if (existingScript) {
      existingScript.remove();
    }
    
    document.head.appendChild(script);

    return () => {
      const scriptToRemove = document.getElementById(`structured-data-${vehicle.id}`);
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, [vehicle, url]);

  return null;
}

interface SearchResultsStructuredDataProps {
  vehicles: Array<{
    id: string;
    title: string;
    advertisedPrice?: number | string | null;
    imageUrls?: string[] | null;
  }>;
  searchQuery?: string;
  totalResults: number;
  vertical: string;
}

export function SearchResultsStructuredData({ 
  vehicles, 
  searchQuery, 
  totalResults,
  vertical 
}: SearchResultsStructuredDataProps) {
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'structured-data-search-results';
    
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      "name": searchQuery 
        ? `Search results for "${searchQuery}"` 
        : `${vertical.charAt(0).toUpperCase() + vertical.slice(1)} for Sale`,
      "numberOfItems": totalResults,
      "itemListElement": vehicles.slice(0, 10).map((vehicle, index) => ({
        "@type": "ListItem",
        "position": index + 1,
        "item": {
          "@type": "Vehicle",
          "@id": `${window.location.origin}/${vertical}/vehicle/${vehicle.id}`,
          "name": vehicle.title,
          "image": vehicle.imageUrls?.[0] || undefined,
          "offers": vehicle.advertisedPrice ? {
            "@type": "Offer",
            "price": typeof vehicle.advertisedPrice === 'string' 
              ? parseFloat(vehicle.advertisedPrice) 
              : vehicle.advertisedPrice,
            "priceCurrency": "USD"
          } : undefined
        }
      }))
    };

    script.textContent = JSON.stringify(structuredData);
    
    const existingScript = document.getElementById('structured-data-search-results');
    if (existingScript) {
      existingScript.remove();
    }
    
    document.head.appendChild(script);

    return () => {
      const scriptToRemove = document.getElementById('structured-data-search-results');
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, [vehicles, searchQuery, totalResults, vertical]);

  return null;
}

// Dealer/AutoDealer structured data
interface DealerStructuredDataProps {
  dealer: {
    id: string;
    name: string;
    description?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    zip?: string | null;
    phone?: string | null;
    email?: string | null;
    website?: string | null;
    logoUrl?: string | null;
    rating?: number | null;
    reviewCount?: number | null;
  };
  url: string;
}

export function DealerStructuredData({ dealer, url }: DealerStructuredDataProps) {
  useEffect(() => {
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "AutoDealer",
      "@id": url,
      "name": dealer.name,
      "url": url,
      "description": dealer.description || undefined,
      "image": dealer.logoUrl || undefined,
      "telephone": dealer.phone || undefined,
      "email": dealer.email || undefined,
      "address": (dealer.address || dealer.city) ? {
        "@type": "PostalAddress",
        "streetAddress": dealer.address || undefined,
        "addressLocality": dealer.city || undefined,
        "addressRegion": dealer.state || undefined,
        "postalCode": dealer.zip || undefined,
        "addressCountry": "US"
      } : undefined,
      "aggregateRating": dealer.rating ? {
        "@type": "AggregateRating",
        "ratingValue": dealer.rating,
        "reviewCount": dealer.reviewCount || 1,
        "bestRating": 5,
        "worstRating": 1
      } : undefined,
      "sameAs": dealer.website || undefined
    };

    injectStructuredData(`structured-data-dealer-${dealer.id}`, structuredData);
    return () => removeStructuredData(`structured-data-dealer-${dealer.id}`);
  }, [dealer, url]);

  return null;
}

// Homepage structured data (WebSite + Organization)
interface HomepageStructuredDataProps {
  siteName: string;
  siteUrl: string;
  description: string;
  logoUrl?: string;
  searchUrl?: string;
}

export function HomepageStructuredData({ 
  siteName, 
  siteUrl, 
  description, 
  logoUrl,
  searchUrl 
}: HomepageStructuredDataProps) {
  useEffect(() => {
    const websiteData = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": siteName,
      "url": siteUrl,
      "description": description,
      "potentialAction": searchUrl ? {
        "@type": "SearchAction",
        "target": {
          "@type": "EntryPoint",
          "urlTemplate": `${searchUrl}?q={search_term_string}`
        },
        "query-input": "required name=search_term_string"
      } : undefined
    };

    const organizationData = {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": siteName,
      "url": siteUrl,
      "logo": logoUrl || undefined,
      "description": description,
      "sameAs": []
    };

    injectStructuredData('structured-data-website', websiteData);
    injectStructuredData('structured-data-organization', organizationData);
    
    return () => {
      removeStructuredData('structured-data-website');
      removeStructuredData('structured-data-organization');
    };
  }, [siteName, siteUrl, description, logoUrl, searchUrl]);

  return null;
}

// Vertical homepage structured data (WebPage)
interface VerticalPageStructuredDataProps {
  vertical: string;
  title: string;
  description: string;
  url: string;
  breadcrumbs?: Array<{ name: string; url: string }>;
}

export function VerticalPageStructuredData({ 
  vertical, 
  title, 
  description, 
  url,
  breadcrumbs 
}: VerticalPageStructuredDataProps) {
  useEffect(() => {
    const webPageData = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "name": title,
      "description": description,
      "url": url,
      "isPartOf": {
        "@type": "WebSite",
        "name": "SearchShop",
        "url": window.location.origin
      }
    };

    injectStructuredData(`structured-data-webpage-${vertical}`, webPageData);

    if (breadcrumbs && breadcrumbs.length > 0) {
      const breadcrumbData = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": breadcrumbs.map((item, index) => ({
          "@type": "ListItem",
          "position": index + 1,
          "name": item.name,
          "item": item.url
        }))
      };
      injectStructuredData(`structured-data-breadcrumb-${vertical}`, breadcrumbData);
    }
    
    return () => {
      removeStructuredData(`structured-data-webpage-${vertical}`);
      removeStructuredData(`structured-data-breadcrumb-${vertical}`);
    };
  }, [vertical, title, description, url, breadcrumbs]);

  return null;
}

// Manufacturer/Brand structured data
interface ManufacturerStructuredDataProps {
  manufacturer: {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
    logoUrl?: string | null;
    website?: string | null;
  };
  url: string;
  vertical: string;
}

export function ManufacturerStructuredData({ 
  manufacturer, 
  url, 
  vertical 
}: ManufacturerStructuredDataProps) {
  useEffect(() => {
    const brandData = {
      "@context": "https://schema.org",
      "@type": "Brand",
      "@id": url,
      "name": manufacturer.name,
      "url": url,
      "description": manufacturer.description || `${manufacturer.name} ${vertical} manufacturer`,
      "logo": manufacturer.logoUrl || undefined,
      "sameAs": manufacturer.website || undefined
    };

    injectStructuredData(`structured-data-brand-${manufacturer.id}`, brandData);
    return () => removeStructuredData(`structured-data-brand-${manufacturer.id}`);
  }, [manufacturer, url, vertical]);

  return null;
}

// Article structured data
interface ArticleStructuredDataProps {
  article: {
    id: string;
    title: string;
    description?: string | null;
    content?: string | null;
    imageUrl?: string | null;
    authorName?: string | null;
    publishedAt?: string | Date | null;
    updatedAt?: string | Date | null;
  };
  url: string;
}

export function ArticleStructuredData({ article, url }: ArticleStructuredDataProps) {
  useEffect(() => {
    const articleData = {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": article.title,
      "description": article.description || undefined,
      "image": article.imageUrl || undefined,
      "url": url,
      "datePublished": article.publishedAt 
        ? new Date(article.publishedAt).toISOString() 
        : undefined,
      "dateModified": article.updatedAt 
        ? new Date(article.updatedAt).toISOString() 
        : article.publishedAt 
          ? new Date(article.publishedAt).toISOString() 
          : undefined,
      "author": article.authorName ? {
        "@type": "Person",
        "name": article.authorName
      } : {
        "@type": "Organization",
        "name": "SearchShop"
      },
      "publisher": {
        "@type": "Organization",
        "name": "SearchShop",
        "url": window.location.origin
      }
    };

    injectStructuredData(`structured-data-article-${article.id}`, articleData);
    return () => removeStructuredData(`structured-data-article-${article.id}`);
  }, [article, url]);

  return null;
}

// FAQ Page structured data
interface FAQStructuredDataProps {
  faqs: Array<{
    question: string;
    answer: string;
  }>;
  pageId?: string;
}

export function FAQStructuredData({ faqs, pageId = 'default' }: FAQStructuredDataProps) {
  useEffect(() => {
    if (faqs.length === 0) return;

    const faqData = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": faqs.map(faq => ({
        "@type": "Question",
        "name": faq.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": faq.answer
        }
      }))
    };

    injectStructuredData(`structured-data-faq-${pageId}`, faqData);
    return () => removeStructuredData(`structured-data-faq-${pageId}`);
  }, [faqs, pageId]);

  return null;
}
