import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from './../src/prisma/prisma.service';
import { createTestApp } from './utils/app';
import { resetDatabase } from './utils/database';
import { promoCodePayload } from './utils/factories';

interface PromoCodeBody {
  id: string;
  code: string;
  discountPercent: number;
  activationLimit: number;
  activationCount: number;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

describe('Promo codes (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a promo code and normalizes its code', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/promo-codes')
      .send(promoCodePayload({ code: ' summer20 ' }))
      .expect(201);

    const body = response.body as PromoCodeBody;

    expect(body).toMatchObject({
      code: 'SUMMER20',
      discountPercent: 20,
      activationLimit: 100,
      activationCount: 0,
    });
    expect(body.id).toEqual(expect.any(String));
    expect(body.expiresAt).toEqual(expect.any(String));
  });

  it('rejects a duplicate code with 409', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/promo-codes')
      .send(promoCodePayload())
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/promo-codes')
      .send(promoCodePayload({ code: 'summer20' }))
      .expect(409);
  });

  const invalidPayloads: Array<[string, Record<string, unknown>]> = [
    ['a discount below 1', { discountPercent: 0 }],
    ['a non-integer discount', { discountPercent: 12.5 }],
    ['a non-positive activation limit', { activationLimit: 0 }],
    ['an expiry date in the past', { expiresAt: '2020-01-01T00:00:00.000Z' }],
    ['an invalid expiry date', { expiresAt: 'tomorrow' }],
    ['an unknown field', { extra: true }],
    ['a missing code', { code: undefined }],
  ];

  it.each(invalidPayloads)('rejects %s with 400', async (_case, overrides) => {
    await request(app.getHttpServer())
      .post('/api/v1/promo-codes')
      .send(promoCodePayload(overrides))
      .expect(400);
  });

  it('lists promo codes newest first', async () => {
    await prisma.promoCode.createMany({
      data: [
        {
          code: 'OLDEST',
          discountPercent: 10,
          activationLimit: 10,
          expiresAt: new Date('2027-01-01T00:00:00.000Z'),
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          code: 'NEWEST',
          discountPercent: 30,
          activationLimit: 10,
          expiresAt: new Date('2027-01-01T00:00:00.000Z'),
          createdAt: new Date('2026-06-01T00:00:00.000Z'),
          updatedAt: new Date('2026-06-01T00:00:00.000Z'),
        },
      ],
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/promo-codes')
      .expect(200);

    const body = response.body as PromoCodeBody[];

    expect(body.map((promoCode) => promoCode.code)).toEqual([
      'NEWEST',
      'OLDEST',
    ]);
  });

  it('finds a promo code by code case-insensitively', async () => {
    await prisma.promoCode.create({
      data: {
        code: 'SUMMER20',
        discountPercent: 20,
        activationLimit: 100,
        expiresAt: new Date('2027-01-01T00:00:00.000Z'),
      },
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/promo-codes/summer20')
      .expect(200);

    expect(response.body).toMatchObject({ code: 'SUMMER20' });
  });

  it('returns 404 for an unknown promo code', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/promo-codes/UNKNOWN')
      .expect(404);
  });

  it('rejects a promo code without an API version prefix', async () => {
    await request(app.getHttpServer()).get('/promo-codes').expect(404);
  });
});
