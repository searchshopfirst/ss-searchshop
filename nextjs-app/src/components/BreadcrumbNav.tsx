import { ChevronRight } from "lucide-react";
import { useEffect } from "react";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbNavProps {
  items: BreadcrumbItem[];
  className?: string;
}

export default function BreadcrumbNav({ items, className = "" }: BreadcrumbNavProps) {
  // Generate JSON-LD structured data for SEO
  useEffect(() => {
    const baseUrl = window.location.origin;
    const itemListElement = items.map((item, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "name": item.label,
      ...(item.href && { "item": `${baseUrl}${item.href}` })
    }));

    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": itemListElement
    };

    // Remove any existing breadcrumb schema
    const existingScript = document.querySelector('script[type="application/ld+json"][data-breadcrumb="true"]');
    if (existingScript) {
      existingScript.remove();
    }

    // Add new breadcrumb schema
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-breadcrumb', 'true');
    script.textContent = JSON.stringify(breadcrumbSchema);
    document.head.appendChild(script);

    return () => {
      // Cleanup on unmount
      const scriptToRemove = document.querySelector('script[type="application/ld+json"][data-breadcrumb="true"]');
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, [items]);

  return (
    <nav 
      className={`hidden lg:flex items-center gap-1 lg:gap-2 text-xs lg:text-sm text-muted-foreground flex-wrap ${className}`}
      aria-label="Breadcrumb"
      data-testid="breadcrumb"
    >
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          {item.href ? (
            <a 
              href={item.href} 
              className="hover:text-foreground hover-elevate px-2 py-1 rounded-md"
              data-testid={`breadcrumb-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
            >
              {item.label}
            </a>
          ) : (
            <span 
              className="text-foreground font-medium px-2 py-1"
              data-testid={`breadcrumb-current`}
            >
              {item.label}
            </span>
          )}
          {index < items.length - 1 && (
            <ChevronRight className="w-4 h-4 flex-shrink-0" />
          )}
        </div>
      ))}
    </nav>
  );
}
