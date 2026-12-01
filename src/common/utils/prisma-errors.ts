import { Prisma } from '../../generated/prisma/client';

/**
 * Narrows an unknown error to a Prisma known request error with the given code.
 */
export function isPrismaError(
  error: unknown,
  code: string,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}
