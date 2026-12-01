import {
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isPrismaError } from '../common/utils/prisma-errors';
import { retryOnTransactionConflict } from '../common/utils/retry';
import { normalizeCode, normalizeEmail } from '../common/utils/text';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivationResponseDto } from './dto/activation-response.dto';
import { CreateActivationDto } from './dto/create-activation.dto';

@Injectable()
export class ActivationsService {
  constructor(private readonly prisma: PrismaService) {}

  async activate(dto: CreateActivationDto): Promise<ActivationResponseDto> {
    const code = normalizeCode(dto.code);
    const email = normalizeEmail(dto.email);

    try {
      return await retryOnTransactionConflict(() =>
        this.reserveActivation(code, email),
      );
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'This email has already activated this promo code',
        );
      }

      throw error;
    }
  }

  /**
   * Reserves a slot and creates the activation in one transaction.
   *
   * `SELECT ... FOR UPDATE` locks the promo code row, so concurrent requests
   * for the same code are serialized: each one sees the counter updated by the
   * previous transaction. The counter increment and the activation are part of
   * the same transaction, keeping them consistent on rollback.
   */
  private async reserveActivation(
    code: string,
    email: string,
  ): Promise<ActivationResponseDto> {
    return this.prisma.$transaction(
      async (tx) => {
        const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM promo_codes WHERE code = ${code} FOR UPDATE
        `;
        const lockedRow = lockedRows[0];

        if (!lockedRow) {
          throw new NotFoundException(`Promo code "${code}" was not found`);
        }

        const promoCode = await tx.promoCode.findUniqueOrThrow({
          where: { id: lockedRow.id },
        });

        if (promoCode.expiresAt.getTime() <= Date.now()) {
          throw new GoneException(`Promo code "${promoCode.code}" has expired`);
        }

        if (promoCode.activationCount >= promoCode.activationLimit) {
          throw new ConflictException(
            `Promo code "${promoCode.code}" activation limit reached`,
          );
        }

        const activation = await tx.activation.create({
          data: {
            promoCodeId: promoCode.id,
            email,
          },
        });

        await tx.promoCode.update({
          where: { id: promoCode.id },
          data: { activationCount: { increment: 1 } },
        });

        return ActivationResponseDto.fromActivation(activation, promoCode);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
