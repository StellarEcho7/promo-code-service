# AGENTS.md

## Project

Promo code REST API: NestJS 11 + TypeScript + Prisma 7 + PostgreSQL. No auth, no frontend.

Keep Prisma on v7. Prisma 8 is a different platform CLI and is incompatible with this client/schema setup.

## Commands

```bash
npm install                 # install deps + generate Prisma Client
npm run db:up               # start the development PostgreSQL container
npm run db:test:up          # start the test PostgreSQL container on port 5433
npm run prisma:generate     # regenerate client after schema changes
npm run prisma:migrate      # create/apply a dev migration
npm run prisma:deploy       # apply committed migrations
npm run prisma:seed         # insert demo promo codes
npm run start:dev           # API on http://localhost:3000
npm test                    # unit tests
npm run test:e2e            # e2e tests against the test database
npm run lint:check          # eslint without writes
npm run lint                # eslint --fix
npm run format              # prettier
```

## Structure

- `prisma/schema.prisma` — models and DB constraints
- `prisma/migrations/` — committed migrations, never rewrite applied ones
- `prisma/seed.ts` — demo data, idempotent via `upsert`
- `src/config/` — environment validation
- `src/prisma/` — global `PrismaModule` and `PrismaService`
- `src/common/` — shared filters and utilities
- `src/health/` — database-aware health endpoint
- `src/promo-codes/` — promo code controller/service/DTOs
- `src/activations/` — activation controller/service/DTOs
- `src/generated/prisma/` — generated client, never edit or commit

## Runtime conventions

- Environment variables are validated with Joi in `ConfigModule`; use `ConfigService`, never `process.env` inside services.
- `PrismaService` is global and uses `PrismaPg`. Never instantiate `PrismaClient` directly in feature modules.
- `configureApp()` in `src/app.setup.ts` is shared by `main.ts` and e2e tests. Keep validation, prefix, filters, and security middleware there.
- Global API prefix is `api/v1`; `/health` is excluded. Swagger is served at `/docs`.
- Global `ValidationPipe` uses `whitelist`, `forbidNonWhitelisted`, and `transform`. DTOs must use `class-validator`.
- The Prisma exception filter maps `P2002` to `409`, `P2025` to `404`, and `P2034` to `409`. Throw domain `HttpException`s from services for business errors.
- Test environment uses `TEST_DATABASE_URL` or the default test database on port `5433`. E2E global setup applies migrations automatically.

## Domain rules

- `code`: trim, uppercase, unique; `discountPercent` 1..100; `activationLimit` >= 1; `expiresAt` must be in the future on creation.
- Normalize email to lowercase/trim. `(promoCodeId, email)` is unique.
- Activation is allowed only when the code exists, is not expired, and `activationCount < activationLimit`.
- Run activation in one transaction: atomically reserve a slot (conditional `UPDATE` or `SELECT ... FOR UPDATE`), then create the `Activation`. Keep `activationCount` consistent with it.
- Map duplicate email and exhausted limit to `409`; expired code to `410`; missing code to `404`. Never expose Prisma errors.
- Retry serialization/deadlock failures (`P2034`) with a small backoff.

## API contract

`POST /api/v1/promo-codes`, `GET /api/v1/promo-codes`, `GET /api/v1/promo-codes/:code`, `POST /api/v1/activations`, `GET /health`. See `README.md` for payloads and status codes; keep it in sync with behavior.

## Conventions

Prettier: single quotes, trailing commas. Run `lint:check` and tests before finishing. Use Nest exceptions (`NotFoundException`, `ConflictException`, `GoneException`).

Never create a commit unless the user explicitly asks for one.
