import { ApiProperty } from '@nestjs/swagger';
import type { Activation, PromoCode } from '../../generated/prisma/client';

export class ActivationResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: 'b6d1a8f4-2c3e-4a5b-8f9d-0e1c2b3a4d5e',
  })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    example: '3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90',
  })
  promoCodeId!: string;

  @ApiProperty({ example: 'SUMMER20' })
  code!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty({ example: 20 })
  discountPercent!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-02T12:05:00.000Z',
  })
  createdAt!: Date;

  static fromActivation(
    activation: Activation,
    promoCode: Pick<PromoCode, 'id' | 'code' | 'discountPercent'>,
  ): ActivationResponseDto {
    return {
      id: activation.id,
      promoCodeId: promoCode.id,
      code: promoCode.code,
      email: activation.email,
      discountPercent: promoCode.discountPercent,
      createdAt: activation.createdAt,
    };
  }
}
