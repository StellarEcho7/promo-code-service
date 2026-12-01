import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { normalizeCode, normalizeEmail } from '../../common/utils/text';

const CODE_PATTERN = /^[A-Z0-9_-]+$/;

export class CreateActivationDto {
  @ApiProperty({
    description: 'Promo code to activate. Case-insensitive.',
    example: 'SUMMER20',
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
    description: 'Email address of the user activating the promo code.',
    example: 'user@example.com',
  })
  @Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? normalizeEmail(value) : (value as unknown),
  )
  @IsEmail()
  @MaxLength(320)
  email!: string;
}
