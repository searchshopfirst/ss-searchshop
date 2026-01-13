/**
 * Universal Delimiter Parser
 * 
 * Handles various delimiter formats commonly found in vehicle data feeds:
 * - Pipe (|) - most common in scraper API
 * - Semicolon (;) - common in CSV/feed exports
 * - Newline (\n, \r\n) - common in multi-line text fields
 * - Tab (\t) - common in TSV exports
 * - Comma (,) - fallback for general CSV
 * - Double pipe (||) - sometimes used as separator
 */

export interface DelimiterParseOptions {
  minLength?: number;        // Minimum string length to consider splitting (default: 0)
  filterEmpty?: boolean;     // Remove empty strings after splitting (default: true)
  trimItems?: boolean;       // Trim whitespace from each item (default: true)
  validateUrls?: boolean;    // For URL fields, only keep valid URLs (default: false)
}

const DEFAULT_OPTIONS: DelimiterParseOptions = {
  minLength: 0,
  filterEmpty: true,
  trimItems: true,
  validateUrls: false
};

/**
 * Detects the most likely delimiter in a string
 * Priority: || > | > \r\n > \n > ; > \t > ,
 */
export function detectDelimiter(value: string): string {
  // Check in order of specificity (most specific first)
  if (value.includes('||')) return '||';
  if (value.includes('|')) return '|';
  if (value.includes('\r\n')) return '\r\n';
  if (value.includes('\n')) return '\n';
  if (value.includes(';')) return ';';
  if (value.includes('\t')) return '\t';
  if (value.includes(',')) return ',';
  
  // No delimiter found, return empty (value is single item)
  return '';
}

/**
 * Parses a delimited string into an array
 * Automatically detects the delimiter if not specified
 */
export function parseDelimitedString(
  value: string | undefined | null,
  options: DelimiterParseOptions = {}
): string[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  if (!value || typeof value !== 'string') {
    return [];
  }
  
  const trimmedValue = value.trim();
  
  if (!trimmedValue || trimmedValue.length < (opts.minLength || 0)) {
    return [];
  }
  
  const delimiter = detectDelimiter(trimmedValue);
  
  let items: string[];
  if (delimiter) {
    items = trimmedValue.split(delimiter);
  } else {
    // No delimiter found, treat as single item
    items = [trimmedValue];
  }
  
  // Process items
  if (opts.trimItems) {
    items = items.map(item => item.trim());
  }
  
  if (opts.filterEmpty) {
    items = items.filter(item => item.length > 0);
  }
  
  if (opts.validateUrls) {
    items = items.filter(item => {
      try {
        const url = new URL(item);
        return url.protocol === 'http:' || url.protocol === 'https:';
      } catch {
        return false;
      }
    });
  }
  
  return items;
}

/**
 * Parses image URLs with validation
 * Filters out placeholder images and invalid URLs
 */
export function parseImageUrls(value: string | undefined | null): string[] {
  const urls = parseDelimitedString(value, { validateUrls: true });
  
  // Filter out placeholder images
  const placeholderPatterns = [
    'placeholder',
    'via.placeholder.com',
    'coming-soon',
    'coming_soon',
    'no-image',
    'no_image',
    'noimage',
    'default-image',
    'default_image'
  ];
  
  return urls.filter(url => {
    const lowerUrl = url.toLowerCase();
    return !placeholderPatterns.some(pattern => lowerUrl.includes(pattern));
  });
}

/**
 * Parses feature lists with cleanup
 */
export function parseFeatures(value: string | undefined | null): string[] {
  return parseDelimitedString(value, { 
    filterEmpty: true, 
    trimItems: true,
    minLength: 2 // Skip very short strings that are likely errors
  });
}

/**
 * Ensures a value is a proper array, parsing if needed
 * Handles cases where an array contains a single delimited string
 */
export function ensureArray(value: unknown, options: DelimiterParseOptions = {}): string[] {
  if (!value) {
    return [];
  }
  
  if (typeof value === 'string') {
    return parseDelimitedString(value, options);
  }
  
  if (Array.isArray(value)) {
    // Check if array contains single element that needs splitting
    if (value.length === 1 && typeof value[0] === 'string') {
      const detected = detectDelimiter(value[0]);
      if (detected && detected !== ',') {
        // Has a non-comma delimiter, split it
        return parseDelimitedString(value[0], options);
      }
    }
    
    // Array is fine, just clean it up
    return value
      .filter((item): item is string => typeof item === 'string')
      .map(item => options.trimItems !== false ? item.trim() : item)
      .filter(item => options.filterEmpty !== false ? item.length > 0 : true);
  }
  
  // Unknown type, try to stringify
  return [String(value)];
}

/**
 * Ensures image URLs are properly parsed and validated
 */
export function ensureImageUrls(value: unknown): string[] {
  if (!value) {
    return [];
  }
  
  let urls: string[];
  
  if (typeof value === 'string') {
    urls = parseImageUrls(value);
  } else if (Array.isArray(value)) {
    // Check if array contains single delimited string
    if (value.length === 1 && typeof value[0] === 'string') {
      const detected = detectDelimiter(value[0]);
      if (detected) {
        urls = parseImageUrls(value[0]);
      } else {
        urls = value.filter((u): u is string => typeof u === 'string' && u.startsWith('http'));
      }
    } else {
      urls = value.filter((u): u is string => typeof u === 'string' && u.startsWith('http'));
    }
  } else {
    return [];
  }
  
  // Filter out placeholder images
  const placeholderPatterns = [
    'placeholder',
    'via.placeholder.com',
    'coming-soon',
    'coming_soon',
    'no-image',
    'no_image',
    'noimage',
    'default-image',
    'default_image'
  ];
  
  return urls.filter(url => {
    const lowerUrl = url.toLowerCase();
    return !placeholderPatterns.some(pattern => lowerUrl.includes(pattern));
  });
}

/**
 * Ensures features are properly parsed
 */
export function ensureFeatures(value: unknown): string[] {
  return ensureArray(value, { filterEmpty: true, trimItems: true });
}
