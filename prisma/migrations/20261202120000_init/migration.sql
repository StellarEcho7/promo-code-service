-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "promo_codes" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "discount_percent" INTEGER NOT NULL,
    "activation_limit" INTEGER NOT NULL,
    "activation_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "promo_codes_discount_percent_check" CHECK ("discount_percent" BETWEEN 1 AND 100),
    CONSTRAINT "promo_codes_activation_limit_check" CHECK ("activation_limit" > 0),
    CONSTRAINT "promo_codes_activation_count_check" CHECK ("activation_count" >= 0 AND "activation_count" <= "activation_limit")
);

-- CreateTable
CREATE TABLE "activations" (
    "id" UUID NOT NULL,
    "promo_code_id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "promo_codes_code_key" ON "promo_codes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "activations_promo_code_id_email_key" ON "activations"("promo_code_id", "email");

-- AddForeignKey
ALTER TABLE "activations" ADD CONSTRAINT "activations_promo_code_id_fkey" FOREIGN KEY ("promo_code_id") REFERENCES "promo_codes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
