import { config } from 'dotenv';

config({ path: '.env.test', quiet: true });

const defaultTestDatabaseUrl =
  'postgresql://postgres:postgres@localhost:5433/promo_codes_test?schema=public';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? defaultTestDatabaseUrl;
process.env.PORT = process.env.PORT ?? '3001';
