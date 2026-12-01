import { isPrismaError } from './prisma-errors';

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 50;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries an operation that failed with a Prisma transaction conflict (P2034),
 * which covers serialization failures and deadlocks. The delay grows linearly
 * between attempts. Any other error is rethrown immediately.
 */
export async function retryOnTransactionConflict<T>(
  operation: () => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isPrismaError(error, 'P2034') || attempt === MAX_ATTEMPTS) {
        throw error;
      }

      lastError = error;
      await delay(BASE_DELAY_MS * attempt);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Transaction retry failed');
}
