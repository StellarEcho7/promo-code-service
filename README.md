# Promo Code Service

REST API for managing promo codes and activating them by email. The service enforces expiry, activation limits, and one activation per email per promo code.

![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql)

> **Implementation status:** the database schema, API contract, and runtime infrastructure are ready. Feature modules (`promo-codes`, `activations`) are still in progress; the [API](#api) section describes the target behavior.

## Features

- create a promo code with a discount percentage, activation limit, and expiry date;
- get a promo code by code and list all promo codes;
- activate a promo code by email;
- one activation per promo code and email pair;
- reject activations beyond the limit or after expiry;
- concurrency-safe activation enforced at the database level;
- validated environment configuration and Prisma migrations;
- Swagger documentation, health check, Docker Compose, and CI.

Update and delete endpoints are intentionally out of scope: the assignment only requires create, read, and list operations.

## Stack

- **Node.js 22.18+**, TypeScript 5
- **NestJS 11**
- **Prisma 7** + `@prisma/adapter-pg`
- **PostgreSQL 14+**
- `class-validator`, `class-transformer`, `@nestjs/config`, Joi
- Swagger, Helmet, Jest, Supertest, Docker Compose, GitHub Actions

## Data Model

```mermaid
erDiagram
  PROMO_CODES ||--o{ ACTIVATIONS : has
  PROMO_CODES {
    uuid id PK
    varchar code UK
    int discount_percent
    int activation_limit
    int activation_count
    timestamp expires_at
    timestamp created_at
    timestamp updated_at
  }
  ACTIVATIONS {
    uuid id PK
    uuid promo_code_id FK
    varchar email
    timestamp created_at
  }
```

Key constraints:

| Constraint | Where |
| --- | --- |
| `code` is unique | `promo_codes_code_key` |
| `(promo_code_id, email)` is unique | `activations_promo_code_id_email_key` |
| `discount_percent` is between 1 and 100 | `CHECK` constraint |
| `activation_limit > 0` | `CHECK` constraint |
| `0 <= activation_count <= activation_limit` | `CHECK` constraint |
| Activations are deleted with their promo code | `ON DELETE CASCADE` |

`activation_count` is a denormalized counter of successful activations. It enables an atomic limit check and is maintained in the same transaction that creates an `Activation`.

## API

Base URL: `http://localhost:3000/api/v1`. Payloads are JSON. Authentication is not required.

Swagger UI is available at `http://localhost:3000/docs`.

### `POST /promo-codes`

Creates a promo code. The code is trimmed and uppercased.

```json
{
  "code": "summer20",
  "discountPercent": 20,
  "activationLimit": 100,
  "expiresAt": "2027-01-01T00:00:00.000Z"
}
```

**201 Created**

```json
{
  "id": "3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90",
  "code": "SUMMER20",
  "discountPercent": 20,
  "activationLimit": 100,
  "activationCount": 0,
  "expiresAt": "2027-01-01T00:00:00.000Z",
  "createdAt": "2026-12-02T12:00:00.000Z",
  "updatedAt": "2026-12-02T12:00:00.000Z"
}
```

Errors: `400` for invalid input, `409` if a promo code with the same code already exists.

### `GET /promo-codes`

Returns all promo codes, newest first.

**200 OK**

```json
[
  {
    "id": "3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90",
    "code": "SUMMER20",
    "discountPercent": 20,
    "activationLimit": 100,
    "activationCount": 3,
    "expiresAt": "2027-01-01T00:00:00.000Z",
    "createdAt": "2026-12-02T12:00:00.000Z",
    "updatedAt": "2026-12-02T12:00:00.000Z"
  }
]
```

### `GET /promo-codes/:code`

Returns a promo code by code. Code lookup is case-insensitive.

**200 OK** — the promo code object in the same format as above.

**404 Not Found** — the promo code does not exist.

### `POST /activations`

Activates a promo code by email.

```json
{
  "code": "SUMMER20",
  "email": "user@example.com"
}
```

**201 Created**

```json
{
  "id": "b6d1a8f4-2c3e-4a5b-8f9d-0e1c2b3a4d5e",
  "promoCodeId": "3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90",
  "code": "SUMMER20",
  "email": "user@example.com",
  "discountPercent": 20,
  "createdAt": "2026-12-02T12:05:00.000Z"
}
```

| Status | Situation |
| --- | --- |
| `400` | Invalid request body |
| `404` | Promo code not found |
| `409` | This email has already activated the promo code |
| `409` | Activation limit reached |
| `410` | Promo code has expired |

Example error response:

```json
{
  "statusCode": 409,
  "message": "Promo code activation limit reached",
  "error": "Conflict"
}
```

### `GET /health`

Checks the service and database connection. This endpoint is excluded from the global `/api/v1` prefix.

```json
{
  "status": "ok",
  "database": "up",
  "timestamp": "2026-12-02T12:00:00.000Z"
}
```

Returns `503 Service Unavailable` when the database cannot be reached.

## Validation Rules

| Field | Rule |
| --- | --- |
| `code` | string of 3–64 characters: `A-Z`, `a-z`, `0-9`, `_`, `-`; normalized to uppercase |
| `discountPercent` | integer from 1 to 100 |
| `activationLimit` | integer greater than or equal to 1 |
| `expiresAt` | ISO 8601 date; must be in the future at creation time |
| `email` | valid email address, at most 320 characters; normalized to lowercase |

Global `ValidationPipe` uses `whitelist`, `forbidNonWhitelisted`, and `transform`, so unknown fields are rejected and payloads are converted to DTO types.

## Concurrency and Integrity

Activation runs in a single transaction:

1. Input values are normalized.
2. A slot is atomically reserved inside the transaction: either a conditional `UPDATE` that checks `activation_count < activation_limit` and the expiry date, or a row lock on the promo code via `SELECT ... FOR UPDATE`.
3. An `Activation` record is created.
4. If the unique index on `(promo_code_id, email)` detects a duplicate, the transaction is rolled back together with the counter increment, and the client receives `409`.
5. Serialization and deadlock errors (`P2034`) are retried with a short backoff.

This approach prevents two concurrent requests from exceeding the limit or creating a duplicate. Application checks are additionally backed by PostgreSQL `UNIQUE` and `CHECK` constraints.

## Runtime Infrastructure

- **Environment validation** — Joi validates `NODE_ENV`, `PORT`, and `DATABASE_URL` at startup; the process fails fast on invalid configuration.
- **Prisma lifecycle** — a global `PrismaService` uses the `PrismaPg` adapter, connects on module init, and disconnects on shutdown.
- **Global error handling** — Prisma errors are mapped to HTTP responses (`P2002` → `409`, `P2025` → `404`, `P2034` → `409`).
- **Swagger** — interactive API documentation at `/docs`.
- **Health check** — `GET /health` verifies the database connection.
- **Security headers** — Helmet is enabled globally.
- **Graceful shutdown** — Nest shutdown hooks close the Prisma connection.

## Getting Started

### Requirements

- Node.js 22.18+ (required by Prisma 7)
- PostgreSQL 14+
- npm
- Docker Compose (optional, for the local database)

### 1. Install dependencies

```bash
npm install
```

The `postinstall` hook generates Prisma Client into `src/generated/prisma`.

### 2. Configure environment variables

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

| Variable | Purpose | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/promo_codes?schema=public` |
| `PORT` | HTTP server port | `3000` |

### 3. Start the database

Using Docker Compose:

```bash
npm run db:up
```

Or create a database in an existing PostgreSQL instance:

```sql
CREATE DATABASE promo_codes;
```

### 4. Run migrations

Apply the committed migration:

```bash
npm run prisma:deploy
```

Create a new migration after changing the schema:

```bash
npm run prisma:migrate -- --name <migration-name>
```

Optional demo data:

```bash
npm run prisma:seed
```

### 5. Start the server

```bash
npm run start:dev
```

The API is available at `http://localhost:3000/api/v1`, Swagger at `http://localhost:3000/docs`, and the health check at `http://localhost:3000/health`.

## Tests

Start the isolated test database first:

```bash
npm run db:test:up
```

Optionally copy the test environment template if you need a custom test database URL:

```bash
cp .env.test.example .env.test
```

Then run:

```bash
npm test          # unit tests
npm run test:e2e  # e2e HTTP contract tests
npm run test:cov  # coverage
```

E2E tests use `TEST_DATABASE_URL` from `.env.test` or default to `postgresql://postgres:postgres@localhost:5433/promo_codes_test`. Jest global setup applies migrations automatically.

Before submitting changes:

```bash
npm run lint:check
npm run format
npm test
npm run test:e2e
```

Continuous integration runs the same checks in GitHub Actions with a PostgreSQL service container.

## Project Structure

```text
.
├── .github/workflows/ci.yml   # lint, tests, build
├── prisma/
│   ├── schema.prisma          # models and constraints
│   ├── seed.ts                # demo data
│   └── migrations/            # versioned migrations
├── src/
│   ├── activations/           # activations
│   ├── common/                # shared filters and utilities
│   ├── config/                # environment validation
│   ├── generated/prisma/      # generated client (gitignored)
│   ├── health/                # health endpoint
│   ├── prisma/                # Prisma module and service
│   ├── promo-codes/           # promo codes
│   ├── app.module.ts
│   ├── app.setup.ts           # shared app configuration
│   └── main.ts
├── test/                      # e2e tests and test setup
├── AGENTS.md                  # AI agent guidelines
├── compose.yaml               # development and test databases
├── prisma.config.ts
├── .env.example
├── .env.test.example
└── package.json
```

## Design Decisions

- **UUIDs** instead of auto-increment IDs: they do not expose record counts and work well in distributed scenarios.
- **UTC timestamps** for all date fields; clients send `expiresAt` in ISO 8601 format.
- **Input normalization**: codes are uppercased and emails are lowercased, making uniqueness checks predictable.
- **Denormalized counter** `activation_count` enables atomic limit checks without an expensive `COUNT(*)` on every activation.
- **Database constraints** duplicate business validation and protect data from application bugs.
- **Versioned API prefix** `/api/v1` keeps the public contract stable while the service evolves.
- **No authentication, frontend, or deployment** — intentionally out of scope for the assignment.
