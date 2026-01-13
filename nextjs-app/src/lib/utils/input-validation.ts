/**
 * Input validation and sanitization utilities for API routes
 * These provide an extra layer of protection on top of Drizzle ORM's parameterization
 */

/**
 * Sanitize a search query string
 * Removes potentially dangerous characters and limits length
 * @param query - Raw user input
 * @param maxLength - Maximum allowed length (default 100)
 * @returns Sanitized string
 */
export function sanitizeSearchQuery(query: string | null | undefined, maxLength = 100): string {
  if (!query || typeof query !== 'string') return '';
  
  return query
    .trim()
    .slice(0, maxLength)
    .replace(/[<>'"`;\\]/g, ''); // Remove characters that could be used for injection
}

/**
 * Validate and sanitize a vertical parameter
 * Only allows known vertical values
 * @param vertical - Raw vertical parameter
 * @returns Validated vertical or null
 */
export function validateVertical(vertical: string | null | undefined): string | null {
  if (!vertical || typeof vertical !== 'string') return null;
  
  const validVerticals = ['rv', 'boat', 'auto', 'cycle', 'atv', 'snowmobile'];
  const normalized = vertical.toLowerCase().trim();
  
  return validVerticals.includes(normalized) ? normalized : null;
}

/**
 * Validate and parse a numeric parameter
 * @param value - Raw string value
 * @param defaultValue - Default if invalid
 * @param min - Minimum allowed value
 * @param max - Maximum allowed value
 * @returns Validated number
 */
export function validateNumericParam(
  value: string | null | undefined, 
  defaultValue: number, 
  min = 0, 
  max = 10000
): number {
  if (!value) return defaultValue;
  
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) return defaultValue;
  
  return Math.min(Math.max(parsed, min), max);
}

/**
 * Validate and sanitize a state code
 * @param state - Raw state parameter
 * @returns Uppercase 2-letter state code or null
 */
export function validateStateCode(state: string | null | undefined): string | null {
  if (!state || typeof state !== 'string') return null;
  
  const normalized = state.toUpperCase().trim();
  
  // Only allow 2-letter state codes
  if (!/^[A-Z]{2}$/.test(normalized)) return null;
  
  return normalized;
}

/**
 * Validate a UUID parameter
 * @param id - Raw UUID parameter
 * @returns Valid UUID or null
 */
export function validateUUID(id: string | null | undefined): string | null {
  if (!id || typeof id !== 'string') return null;
  
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const trimmed = id.trim();
  
  return uuidRegex.test(trimmed) ? trimmed : null;
}

/**
 * Sanitize text for safe LIKE pattern matching
 * Escapes special SQL LIKE characters
 * @param text - Raw text
 * @returns Escaped text safe for LIKE patterns
 */
export function escapeLikePattern(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
}
