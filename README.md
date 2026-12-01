# Promo Code Service

REST API for managing promo codes and activating them by email. The service enforces expiry, activation limits, and one activation per email per promo code.

![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql)

> **Implementation status:** the database schema, initial migration, and API contract are ready. Controllers, DTOs, and services are still in progress; the [API](#api) section describes the target behavior.

## Features

- create a promo code with a discount percentage, activation limit, and expiry date;
- get a promo code by code and list all promo codes;
- activate a promo code by email;
- one activation per promo code and email pair;
- reject activations beyond the limit or after expiry;
- concurrency-safe activation enforced at the database level;
- Prisma migrations and request validation.

Update and delete endpoints are intentionally out of scope: the assignment only requires create, read, and list operations.

## Stack

- **Node.js 22.18+**, TypeScript 5
- **NestJS 11**
- **Prisma 7** + `@prisma/adapter-pg`
- **PostgreSQL 14+**
- `class-validator`, `class-transformer`, `@nestjs/config`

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

Base URL: `http://localhost:3000`. Payloads are JSON. Authentication is not required.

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

## Validation Rules

| Field | Rule |
| --- | --- |
| `code` | string of 3–64 characters: `A-Z`, `a-z`, `0-9`, `_`, `-`; normalized to uppercase |
| `discountPercent` | integer from 1 to 100 |
| `activationLimit` | integer greater than or equal to 1 |
| `expiresAt` | ISO 8601 date; must be in the future at creation time |
| `email` | valid email address, at most 320 characters; normalized to lowercase |

## Concurrency and Integrity

Activation runs in a single transaction:

1. Input values are normalized.
2. A slot is atomically reserved inside the transaction: either a conditional `UPDATE` that checks `activation_count < activation_limit` and the expiry date, or a row lock on the promo code via `SELECT ... FOR UPDATE`.
3. An `Activation` record is created.
4. If the unique index on `(promo_code_id, email)` detects a duplicate, the transaction is rolled back together with the counter increment, and the client receives `409`.
5. Serialization and deadlock errors (`P2034`) are retried with a short backoff.

This approach prevents two concurrent requests from exceeding the limit or creating a duplicate. Application checks are additionally backed by PostgreSQL `UNIQUE` and `CHECK` constraints.

## Getting Started

### Requirements

- Node.js 22.18+ (required by Prisma 7)
- PostgreSQL 14+
- npm

### 1. Install dependencies

```bash
npm install
```

The `postinstall` hook generates Prisma Client into `src/generated/prisma`.

### 2. Set up the database

Using Docker:

```bash
docker run --name promo-codes-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=promo_codes \
  -p 5432:5432 \
  -d postgres:16
```

Or create a database in an existing PostgreSQL instance:

```sql
CREATE DATABASE promo_codes;
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

| Variable | Purpose | Example |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/promo_codes?schema=public` |
| `PORT` | HTTP server port | `3000` |

### 4. Run migrations

Apply the committed migration:

```bash
npm run prisma:deploy
```

Create a new migration after changing the schema:

```bash
npm run prisma:migrate -- --name <migration-name>
```

Additional commands:

```bash
npm run prisma:generate   # regenerate the Prisma Client
npm run prisma:studio     # open Prisma Studio
```

### 5. Start the server

```bash
npm run start:dev
```

The API is available at `http://localhost:3000`.

## Tests

```bash
npm test          # unit tests
npm run test:e2e  # e2e HTTP contract tests
npm run test:cov  # coverage
```

Before submitting changes:

```bash
npm run lint
npm run format
npm test
```

## Project Structure

```text
.
├── prisma/
│   ├── schema.prisma          # models and constraints
│   └── migrations/            # versioned migrations
├── src/
│   ├── activations/           # activations
│   ├── promo-codes/           # promo codes
│   ├── generated/prisma/      # generated client (gitignored)
│   ├── app.module.ts
│   └── main.ts
├── test/                      # e2e tests
├── AGENTS.md                  # AI agent guidelines
├── prisma.config.ts
├── .env.example
└── package.json
```

## Design Decisions

- **UUIDs** instead of auto-increment IDs: they do not expose record counts and work well in distributed scenarios.
- **UTC timestamps** for all date fields; clients send `expiresAt` in ISO 8601 format.
- **Input normalization**: codes are uppercased and emails are lowercased, making uniqueness checks predictable.
- **Denormalized counter** `activation_count` enables atomic limit checks without an expensive `COUNT(*)` on every activation.
- **Database constraints** duplicate business validation and protect data from application bugs.
- **No authentication, frontend, or deployment** — intentionally out of scope for the assignment.
