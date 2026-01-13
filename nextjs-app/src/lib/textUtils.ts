/**
 * Clean and sanitize description text by:
 * - Decoding HTML entities
 * - Removing excessive line breaks
 * - Cleaning up special characters
 */
export function cleanDescription(text: string | null | undefined): string {
  if (!text) return '';
  
  let cleaned = text;
  
  // Decode common HTML entities
  const htmlEntities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#039;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&mdash;': '\u2014',
    '&ndash;': '\u2013',
    '&hellip;': '\u2026',
    '&ldquo;': '\u201C',
    '&rdquo;': '\u201D',
    '&lsquo;': '\u2018',
    '&rsquo;': '\u2019',
  };
  
  // Replace HTML entities
  Object.entries(htmlEntities).forEach(([entity, char]) => {
    cleaned = cleaned.replace(new RegExp(entity, 'g'), char);
  });
  
  // Fix common Unicode character encoding issues
  const unicodeFixes: Record<string, string> = {
    '\u00E2\u20AC\u2122': "'",
    '\u00E2\u20AC\u0153': '"',
    '\u00E2\u20AC\u009D': '"',
    '\u00E2\u20AC\u201D': '\u2014',
    '\u00E2\u20AC\u0093': '\u2013',
    '\u00E2\u20AC\u00A6': '\u2026',
    '\u00C2': '',
    '\u00E2\u20AC\u02DC': '\u2018',
    '\u00E2\u20AC\u00A2': '\u2022',
  };
  
  Object.entries(unicodeFixes).forEach(([bad, good]) => {
    cleaned = cleaned.replace(new RegExp(bad, 'g'), good);
  });
  
  // Remove excessive line breaks (more than 2 consecutive)
  cleaned = cleaned.replace(/(\r\n|\r|\n){3,}/g, '\n\n');
  
  // Clean up <br> tags - replace multiple <br> with double line break
  cleaned = cleaned.replace(/(<br\s*\/?>){3,}/gi, '<br><br>');
  
  // Remove trailing/leading whitespace from each line
  cleaned = cleaned.split('\n').map(line => line.trim()).join('\n');
  
  // Remove excessive spaces
  cleaned = cleaned.replace(/ {2,}/g, ' ');
  
  // Normalize ALL CAPS text to proper case (but preserve acronyms and technical terms)
  // First check if the OVERALL text is mostly ALL CAPS
  const textWithoutHtml = cleaned.replace(/<[^>]*>/g, '');
  const uppercaseCount = (textWithoutHtml.match(/[A-Z]/g) || []).length;
  const totalLetters = (textWithoutHtml.match(/[a-zA-Z]/g) || []).length;
  const isOverallCaps = totalLetters > 0 && (uppercaseCount / totalLetters) > 0.5;
  
  if (isOverallCaps) {
    // Split into segments preserving HTML tags
    const segments = cleaned.split(/(<[^>]+>)/g);
    
    cleaned = segments.map(segment => {
      // Skip HTML tags
      if (segment.startsWith('<')) return segment;
      
      // Convert to lowercase first
      let normalized = segment.toLowerCase();
      
      // Capitalize first letter of sentences (after . ! ? or at start)
      normalized = normalized.replace(/(^|[.!?:]\s+)([a-z])/g, (match, separator, letter) => {
        return separator + letter.toUpperCase();
      });
      
      // Capitalize first letter of each word for better readability
      normalized = normalized.replace(/\b\w/g, char => char.toUpperCase());
      
      // Remove (STD) tags and similar technical suffixes
      normalized = normalized.replace(/\s*\(std\)\s*/gi, ' ');
      normalized = normalized.replace(/\s*\(standard\)\s*/gi, ' ');
      
      return normalized;
    }).join('');
    
    // Preserve common acronyms and technical abbreviations in ALL CAPS
    const preserveCaps = [
      'AM/FM', 'FM/AM', 'CD', 'DVD', 'GPS', 'USB', 'AUX', 'AC', 'DC', 'LED', 'LCD', 'HD', 'TV',
      'ABS', 'AWD', 'FWD', 'RWD', '4WD', 'TPMS', 'ESC', 'HVAC', 'A/C',
      'MPG', 'RPM', 'HP', 'MPH', 'KPH', 'VIN', 'BSW', 'SL', 'CM',
      'DOHC', 'SOHC', 'VVT', 'VLP', 'STD', 'CVT', 'I4', 'V6', 'V8',
      'SUV', 'RV', 'ATV', 'PWC', 'LT', 'LS', 'LTZ', 'SLT', 'SLE', 'WT', 'WK', 'LRR', 'SIDI', 'DR'
    ];
    
    preserveCaps.forEach(acronym => {
      const regex = new RegExp(`\\b${acronym}\\b`, 'gi');
      cleaned = cleaned.replace(regex, acronym);
    });
    
    // Clean up extra spaces from removed (STD) tags
    cleaned = cleaned.replace(/\s{2,}/g, ' ');
  }
  
  return cleaned.trim();
}

/**
 * Clean plain text descriptions (non-HTML)
 */
export function cleanPlainText(text: string | null | undefined): string {
  if (!text) return '';
  
  const cleaned = cleanDescription(text);
  
  // Strip any remaining HTML tags for plain text display
  return cleaned.replace(/<[^>]*>/g, '');
}

/**
 * Detect if a string is likely a model number, trim code, or other technical code
 * that should be displayed in ALL CAPS
 */
export function normalizeModelCode(text: string | null | undefined): string {
  if (!text) return '';
  
  const trimmed = text.trim();
  
  // Empty or very long strings are not model codes
  if (!trimmed || trimmed.length > 30) return trimmed;
  
  // Check if it's likely a model number/code:
  // - Contains at least one letter AND one number
  // - Mostly alphanumeric (allows hyphens, underscores, slashes)
  // - Not a full sentence (no spaces or just 1-2 spaces for multi-part codes)
  
  const hasLetter = /[a-zA-Z]/.test(trimmed);
  const hasNumber = /\d/.test(trimmed);
  const spaces = (trimmed.match(/\s/g) || []).length;
  const alphanumericCount = (trimmed.match(/[a-zA-Z0-9]/g) || []).length;
  const totalLength = trimmed.length;
  
  // Must have both letters and numbers
  if (!hasLetter || !hasNumber) return trimmed;
  
  // Must be mostly alphanumeric (at least 70%)
  const alphanumericRatio = alphanumericCount / totalLength;
  if (alphanumericRatio < 0.7) return trimmed;
  
  // Too many spaces indicates it's not a code
  if (spaces > 2) return trimmed;
  
  // This looks like a model code/number - uppercase it
  return trimmed.toUpperCase();
}

