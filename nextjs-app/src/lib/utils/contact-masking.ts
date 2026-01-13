/**
 * Utility functions for masking contact information
 * Used across dealer profiles and contact displays
 */

/**
 * Mask phone number - show only last 4 digits
 * @param phone - The full phone number to mask
 * @returns Masked phone number showing only last 4 digits
 */
export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `(xxx) xxx-${cleaned.slice(-4)}`;
  } else if (cleaned.length === 11) {
    return `+x (xxx) xxx-${cleaned.slice(-4)}`;
  }
  return `xxx-xxx-${cleaned.slice(-4)}`;
}

/**
 * Mask email address - show first character + domain
 * @param email - The full email address to mask
 * @returns Masked email showing only first character and domain
 */
export function maskEmailAddress(email: string): string {
  const [username, domain] = email.split('@');
  if (!username || !domain) return email;
  return `${username[0]}***@${domain}`;
}

/**
 * Format phone number for display
 * @param phone - Raw phone number
 * @returns Formatted phone number
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  } else if (cleaned.length === 11) {
    return `+${cleaned[0]} (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
  }
  return phone;
}
