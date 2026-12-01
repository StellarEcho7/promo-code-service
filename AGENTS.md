# AGENTS.md

## Project

Promo code REST API: NestJS 11 + TypeScript + Prisma 7 + PostgreSQL. No auth, no frontend.

Keep Prisma on v7. Prisma 8 is a different platform CLI and is incompatible with this client/schema setup.

## Commands

```bash
npm install                 # install deps + generate Prisma Client
npm run prisma:generate     # regenerate client after schema changes
npm run prisma:migrate      # create/apply a dev migration
npm run prisma:deploy       # apply committed migrations
npm run start:dev           # API on http://localhost:3000
npm test                    # unit tests
npm run test:e2e            # e2e tests
npm run lint                # eslint --fix
npm run format              # prettier
```

## Structure

- `prisma/schema.prisma` — models and DB constraints
- `prisma/migrations/` — committed migrations, never rewrite applied ones
- `src/promo-codes/` — promo code controller/service/DTOs
- `src/activations/` — activation controller/service/DTOs
- `src/generated/prisma/` — generated client, never edit or commit

Use a single `PrismaService` built with `PrismaPg` and the `@prisma/adapter-pg` adapter. Import `PrismaClient` from `src/generated/prisma/client`.

## Domain rules

- `code`: trim, uppercase, unique; `discountPercent` 1..100; `activationLimit` >= 1; `expiresAt` must be in the future on creation.
- Normalize email to lowercase/trim. `(promoCodeId, email)` is unique.
- Activation is allowed only when the code exists, is not expired, and `activationCount < activationLimit`.
- Run activation in one transaction: atomically reserve a slot (conditional `UPDATE` or `SELECT ... FOR UPDATE`), then create the `Activation`. Keep `activationCount` consistent with it.
- Map duplicate email and exhausted limit to `409`; expired code to `410`; missing code to `404`. Never expose Prisma errors.
- Retry serialization/deadlock failures (`P2034`) with a small backoff.

## API contract

`POST /promo-codes`, `GET /promo-codes`, `GET /promo-codes/:code`, `POST /activations`. See `README.md` for payloads and status codes; keep it in sync with behavior.

Validate input with `class-validator` DTOs (`whitelist`, `forbidNonWhitelisted`, `transform`). Keep controllers thin; business rules live in services.

## Conventions

Prettier: single quotes, trailing commas. Run lint and tests before finishing. Use Nest exceptions (`NotFoundException`, `ConflictException`, `GoneException`).

Never create a commit unless the user explicitly asks for one.
