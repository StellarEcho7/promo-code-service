/**
 * Promo codes are stored in uppercase without surrounding whitespace.
 */
export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Emails are stored in lowercase without surrounding whitespace, so the
 * uniqueness check is case-insensitive.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
