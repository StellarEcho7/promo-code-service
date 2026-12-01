import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from './../src/prisma/prisma.service';
import { createTestApp } from './utils/app';
import { resetDatabase } from './utils/database';
import { promoCodePayload } from './utils/factories';

interface ActivationBody {
  id: string;
  promoCodeId: string;
  code: string;
  email: string;
  discountPercent: number;
  createdAt: string;
}

describe('Activations (e2e)', () => {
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

  async function createPromoCode(
    overrides: Record<string, unknown> = {},
  ): Promise<void> {
    await request(app.getHttpServer())
      .post('/api/v1/promo-codes')
      .send(promoCodePayload(overrides))
      .expect(201);
  }

  it('activates a promo code and increments the activation counter', async () => {
    await createPromoCode();

    const response = await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'summer20', email: ' User@Example.com ' })
      .expect(201);

    const body = response.body as ActivationBody;

    expect(body).toMatchObject({
      code: 'SUMMER20',
      email: 'user@example.com',
      discountPercent: 20,
    });

    const promoCode = await prisma.promoCode.findUnique({
      where: { code: 'SUMMER20' },
    });
    expect(promoCode?.activationCount).toBe(1);

    const activation = await prisma.activation.findUnique({
      where: {
        promoCodeId_email: {
          promoCodeId: promoCode?.id ?? '',
          email: 'user@example.com',
        },
      },
    });
    expect(activation).not.toBeNull();
  });

  it('rejects the same email twice, case-insensitively, with 409', async () => {
    await createPromoCode();

    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'SUMMER20', email: 'user@example.com' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'SUMMER20', email: 'USER@example.com' })
      .expect(409);

    const promoCode = await prisma.promoCode.findUnique({
      where: { code: 'SUMMER20' },
    });
    expect(promoCode?.activationCount).toBe(1);
    expect(await prisma.activation.count()).toBe(1);
  });

  it('rejects an activation when the limit is reached with 409', async () => {
    await createPromoCode({ activationLimit: 1 });

    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'SUMMER20', email: 'first@example.com' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'SUMMER20', email: 'second@example.com' })
      .expect(409);

    const promoCode = await prisma.promoCode.findUnique({
      where: { code: 'SUMMER20' },
    });
    expect(promoCode?.activationCount).toBe(1);
  });

  it('rejects an activation of an expired promo code with 410', async () => {
    await createPromoCode();

    await prisma.promoCode.update({
      where: { code: 'SUMMER20' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'SUMMER20', email: 'user@example.com' })
      .expect(410);
  });

  it('returns 404 for an unknown promo code', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'UNKNOWN', email: 'user@example.com' })
      .expect(404);
  });

  it('rejects an activation with an invalid email with 400', async () => {
    await createPromoCode();

    await request(app.getHttpServer())
      .post('/api/v1/activations')
      .send({ code: 'SUMMER20', email: 'not-an-email' })
      .expect(400);
  });

  it('never exceeds the limit under concurrent requests', async () => {
    await createPromoCode({ code: 'CONCURRENT', activationLimit: 3 });

    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        request(app.getHttpServer())
          .post('/api/v1/activations')
          .send({
            code: 'CONCURRENT',
            email: `user${index}@example.com`,
          }),
      ),
    );

    const created = responses.filter((response) => response.status === 201);
    const conflicted = responses.filter((response) => response.status === 409);

    expect(created).toHaveLength(3);
    expect(conflicted).toHaveLength(5);

    const promoCode = await prisma.promoCode.findUnique({
      where: { code: 'CONCURRENT' },
    });
    expect(promoCode?.activationCount).toBe(3);
    expect(await prisma.activation.count()).toBe(3);
  });
});
