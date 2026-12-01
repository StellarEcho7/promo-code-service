import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PromoCodesService } from './promo-codes.service';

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

type PrismaMock = {
  promoCode: {
    create: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
  };
};

const futureExpiry = '2027-01-01T00:00:00.000Z';

const promoCodeRecord: PromoCodeRecord = {
  id: '3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90',
  code: 'SUMMER20',
  discountPercent: 20,
  activationLimit: 100,
  activationCount: 0,
  expiresAt: new Date(futureExpiry),
  createdAt: new Date('2026-12-02T12:00:00.000Z'),
  updatedAt: new Date('2026-12-02T12:00:00.000Z'),
};

function createPrismaMock(): PrismaMock {
  return {
    promoCode: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };
}

describe('PromoCodesService', () => {
  let prisma: PrismaMock;
  let service: PromoCodesService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new PromoCodesService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('normalizes the code and returns the created promo code', async () => {
      prisma.promoCode.create.mockResolvedValue(promoCodeRecord);

      const result = await service.create({
        code: ' summer20 ',
        discountPercent: 20,
        activationLimit: 100,
        expiresAt: futureExpiry,
      });

      expect(prisma.promoCode.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          code: 'SUMMER20',
          discountPercent: 20,
          activationLimit: 100,
          expiresAt: new Date(futureExpiry),
        }) as unknown,
      });
      expect(result).toMatchObject({
        id: promoCodeRecord.id,
        code: 'SUMMER20',
        activationCount: 0,
      });
    });

    it('rejects an expiry date in the past', async () => {
      await expect(
        service.create({
          code: 'SUMMER20',
          discountPercent: 20,
          activationLimit: 100,
          expiresAt: '2020-01-01T00:00:00.000Z',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.promoCode.create).not.toHaveBeenCalled();
    });

    it('maps a duplicate code to a conflict', async () => {
      prisma.promoCode.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.create({
          code: 'SUMMER20',
          discountPercent: 20,
          activationLimit: 100,
          expiresAt: futureExpiry,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('findAll', () => {
    it('returns promo codes ordered by the database', async () => {
      prisma.promoCode.findMany.mockResolvedValue([promoCodeRecord]);

      await expect(service.findAll()).resolves.toHaveLength(1);
      expect(prisma.promoCode.findMany).toHaveBeenCalledWith({
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findOne', () => {
    it('looks up a promo code by normalized code', async () => {
      prisma.promoCode.findUnique.mockResolvedValue(promoCodeRecord);

      await expect(service.findOne(' summer20 ')).resolves.toMatchObject({
        code: 'SUMMER20',
      });
      expect(prisma.promoCode.findUnique).toHaveBeenCalledWith({
        where: { code: 'SUMMER20' },
      });
    });

    it('throws not found for an unknown code', async () => {
      prisma.promoCode.findUnique.mockResolvedValue(null);

      await expect(service.findOne('UNKNOWN')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
