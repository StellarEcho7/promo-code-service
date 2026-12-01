import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { normalizeCode } from '../../common/utils/text';

const CODE_PATTERN = /^[A-Z0-9_-]+$/;

export class CreatePromoCodeDto {
  @ApiProperty({
    description: 'Unique promo code. Trimmed and converted to uppercase.',
    example: 'SUMMER20',
    minLength: 3,
    maxLength: 64,
  })
  @Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? normalizeCode(value) : (value as unknown),
  )
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  @Matches(CODE_PATTERN, {
    message: 'code may contain only letters, digits, underscores and hyphens',
  })
  code!: string;

  @ApiProperty({
    description: 'Discount percentage applied when the code is activated.',
    example: 20,
    minimum: 1,
    maximum: 100,
  })
  @IsInt()
  @Min(1)
  @Max(100)
  discountPercent!: number;

  @ApiProperty({
    description: 'Maximum number of successful activations.',
    example: 100,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  activationLimit!: number;

  @ApiProperty({
    description: 'Expiry date in ISO 8601 format. Must be in the future.',
    example: '2027-01-01T00:00:00.000Z',
    format: 'date-time',
  })
  @IsISO8601()
  expiresAt!: string;
}
