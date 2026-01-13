import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Normalize display name to proper title case
 * Handles common patterns like "FOREST RIVER" -> "Forest River"
 */
export function normalizeDisplayName(name: string): string {
  if (!name) return '';
  
  // If it's mostly uppercase letters (like "FOREST RIVER"), convert to title case
  const letters = name.replace(/[^a-zA-Z]/g, '');
  if (!letters.length) return name;
  
  const uppercaseRatio = (name.match(/[A-Z]/g) || []).length / letters.length;
  
  if (uppercaseRatio > 0.7 && name.length > 3) {
    // Convert to title case, preserving acronyms and special patterns
    return name
      .toLowerCase()
      .split(' ')
      .map(word => {
        // Keep certain words/patterns uppercase
        const keepUppercase = ['rv', "rv's", 'suv', 'atv', 'gmc', 'bmw', 'iii', 'ii', 'llc', 'inc'];
        if (keepUppercase.includes(word.toLowerCase())) {
          return word.toUpperCase();
        }
        // Capitalize first letter
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }
  
  // If already mixed case or lowercase, just capitalize first letter of each word
  if (name === name.toLowerCase()) {
    return name
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
  
  return name;
}

/**
 * Clean vehicle title by removing stock numbers and "Unknown" placeholders
 * Stock numbers follow patterns like "F110NB - " at the start of titles
 */
export function cleanVehicleTitle(title: string | null | undefined): string {
  if (!title) return 'Vehicle';
  
  let cleanTitle = title;
  
  // Remove stock number prefix pattern (e.g., "F110NB - " or "A125EL - ")
  // Pattern: alphanumeric code followed by " - " at the start of the title
  cleanTitle = cleanTitle.replace(/^[A-Za-z0-9]+-?\s*-\s*/i, '');
  
  // Remove standalone "Unknown" preceded by space
  cleanTitle = cleanTitle.replace(/\s+Unknown(?=\s|$)/g, '').trim();
  
  // If the title becomes empty, use original
  if (!cleanTitle || cleanTitle === 'Unknown') {
    return title;
  }
  
  return cleanTitle;
}

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  
  if (isNaN(numValue)) {
    return '—';
  }
  
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numValue);
}
