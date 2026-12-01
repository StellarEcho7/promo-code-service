import { ApiProperty } from '@nestjs/swagger';
import type { PromoCode } from '../../generated/prisma/client';

export class PromoCodeResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '3f0f5c1e-8c2a-4f1b-9d7e-2a6b8c4d1e90',
  })
  id!: string;

  @ApiProperty({ example: 'SUMMER20' })
  code!: string;

  @ApiProperty({ example: 20 })
  discountPercent!: number;

  @ApiProperty({ example: 100 })
  activationLimit!: number;

  @ApiProperty({ example: 3 })
  activationCount!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2027-01-01T00:00:00.000Z',
  })
  expiresAt!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-02T12:00:00.000Z',
  })
  createdAt!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-02T12:00:00.000Z',
  })
  updatedAt!: Date;

  static fromEntity(promoCode: PromoCode): PromoCodeResponseDto {
    return {
      id: promoCode.id,
      code: promoCode.code,
      discountPercent: promoCode.discountPercent,
      activationLimit: promoCode.activationLimit,
      activationCount: promoCode.activationCount,
      expiresAt: promoCode.expiresAt,
      createdAt: promoCode.createdAt,
      updatedAt: promoCode.updatedAt,
    };
  }
}
