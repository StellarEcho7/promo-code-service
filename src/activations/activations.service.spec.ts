import {
  ConflictException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivationsService } from './activations.service';

type PromoCodeRecord = {
  id: string;
  code: string;
  discountPercent: number;
  activationLimit: number;
  activationCount: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

type ActivationRecord = {
  id: string;
  promoCodeId: string;
  email: string;
  createdAt: Date;
};

type TransactionMock = {
  $queryRaw: jest.Mock;
  promoCode: {
    findUniqueOrThrow: jest.Mock;
    update: jest.Mock;
  };
  activation: {
    create: jest.Mock;
  };
};

type PrismaMock = {
  $transaction: jest.Mock;
};

const promoCodeRecord: PromoCodeRecord = {
  id: '3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90',
  code: 'SUMMER20',
  discountPercent: 20,
  activationLimit: 2,
  activationCount: 0,
  expiresAt: new Date('2027-01-01T00:00:00.000Z'),
  createdAt: new Date('2026-12-02T12:00:00.000Z'),
  updatedAt: new Date('2026-12-02T12:00:00.000Z'),
};

const activationRecord: ActivationRecord = {
  id: 'b6d1a8f4-2c3e-4a5b-8f9d-0e1c2b3a4d5e',
  promoCodeId: promoCodeRecord.id,
  email: 'user@example.com',
  createdAt: new Date('2026-12-02T12:05:00.000Z'),
};

function createTransactionMock(): TransactionMock {
  return {
    $queryRaw: jest.fn(),
    promoCode: {
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
    activation: {
      create: jest.fn(),
    },
  };
}

describe('ActivationsService', () => {
  let tx: TransactionMock;
  let prisma: PrismaMock;
  let service: ActivationsService;

  beforeEach(() => {
    tx = createTransactionMock();
    prisma = {
      $transaction: jest.fn((callback: (client: TransactionMock) => unknown) =>
        callback(tx),
      ),
    };
    service = new ActivationsService(prisma as unknown as PrismaService);
  });

  function arrangeFoundPromoCode(
    overrides: Partial<PromoCodeRecord> = {},
  ): void {
    tx.$queryRaw.mockResolvedValue([{ id: promoCodeRecord.id }]);
    tx.promoCode.findUniqueOrThrow.mockResolvedValue({
      ...promoCodeRecord,
      ...overrides,
    });
  }

  it('creates an activation and increments the counter', async () => {
    arrangeFoundPromoCode();
    tx.activation.create.mockResolvedValue(activationRecord);
    tx.promoCode.update.mockResolvedValue(promoCodeRecord);

    await expect(
      service.activate({ code: ' summer20 ', email: ' User@Example.com ' }),
    ).resolves.toEqual({
      id: activationRecord.id,
      promoCodeId: promoCodeRecord.id,
      code: 'SUMMER20',
      email: 'user@example.com',
      discountPercent: 20,
      createdAt: activationRecord.createdAt,
    });

    expect(tx.activation.create).toHaveBeenCalledWith({
      data: {
        promoCodeId: promoCodeRecord.id,
        email: 'user@example.com',
      },
    });
    expect(tx.promoCode.update).toHaveBeenCalledWith({
      where: { id: promoCodeRecord.id },
      data: { activationCount: { increment: 1 } },
    });
  });

  it('throws not found when the promo code does not exist', async () => {
    tx.$queryRaw.mockResolvedValue([]);

    await expect(
      service.activate({ code: 'UNKNOWN', email: 'user@example.com' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws gone when the promo code has expired', async () => {
    arrangeFoundPromoCode({
      expiresAt: new Date('2020-01-01T00:00:00.000Z'),
    });

    await expect(
      service.activate({ code: 'SUMMER20', email: 'user@example.com' }),
    ).rejects.toBeInstanceOf(GoneException);
    expect(tx.activation.create).not.toHaveBeenCalled();
  });

  it('throws conflict when the activation limit is reached', async () => {
    arrangeFoundPromoCode({ activationCount: 2, activationLimit: 2 });

    await expect(
      service.activate({ code: 'SUMMER20', email: 'user@example.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.activation.create).not.toHaveBeenCalled();
  });

  it('maps a duplicate email to a conflict', async () => {
    arrangeFoundPromoCode();
    tx.activation.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.activate({ code: 'SUMMER20', email: 'user@example.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('retries a transaction conflict and succeeds', async () => {
    arrangeFoundPromoCode();
    tx.activation.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Deadlock detected', {
        code: 'P2034',
        clientVersion: 'test',
      }),
    );
    tx.activation.create.mockResolvedValueOnce(activationRecord);
    tx.promoCode.update.mockResolvedValue(promoCodeRecord);

    await expect(
      service.activate({ code: 'SUMMER20', email: 'user@example.com' }),
    ).resolves.toMatchObject({ email: 'user@example.com' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });
});
