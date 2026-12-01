import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ActivationsModule } from './activations/activations.module';
import { envValidationSchema } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { PromoCodesModule } from './promo-codes/promo-codes.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: (config: Record<string, unknown>) => {
        const result = envValidationSchema.validate(config, {
          abortEarly: false,
          allowUnknown: true,
        }) as { error?: Error; value: Record<string, unknown> };

        if (result.error) {
          throw new Error(
            `Environment validation failed: ${result.error.message}`,
          );
        }

        return result.value;
      },
    }),
    PrismaModule,
    HealthModule,
    PromoCodesModule,
    ActivationsModule,
  ],
})
export class AppModule {}
