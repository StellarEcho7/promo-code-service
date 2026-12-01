const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A valid promo code payload with a future expiry date.
 */
export function promoCodePayload(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    code: 'SUMMER20',
    discountPercent: 20,
    activationLimit: 100,
    expiresAt: new Date(Date.now() + DAY_MS).toISOString(),
    ...overrides,
  };
}
