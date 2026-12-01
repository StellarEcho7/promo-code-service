import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PromoCodesModule } from './promo-codes/promo-codes.module';
import { ActivationsModule } from './activations/activations.module';

@Module({
  imports: [PromoCodesModule, ActivationsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
