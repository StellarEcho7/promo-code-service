import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isPrismaError } from '../common/utils/prisma-errors';
import { normalizeCode } from '../common/utils/text';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { PromoCodeResponseDto } from './dto/promo-code-response.dto';

@Injectable()
export class PromoCodesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePromoCodeDto): Promise<PromoCodeResponseDto> {
    const code = normalizeCode(dto.code);
    const expiresAt = new Date(dto.expiresAt);

    if (Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException('expiresAt must be a valid ISO 8601 date');
    }

    if (expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('expiresAt must be in the future');
    }

    try {
      const promoCode = await this.prisma.promoCode.create({
        data: {
          code,
          discountPercent: dto.discountPercent,
          activationLimit: dto.activationLimit,
          expiresAt,
        },
      });

      return PromoCodeResponseDto.fromEntity(promoCode);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(`Promo code "${code}" already exists`);
      }

      throw error;
    }
  }

  async findAll(): Promise<PromoCodeResponseDto[]> {
    const promoCode = await this.prisma.promoCode.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return promoCode.map((item) => PromoCodeResponseDto.fromEntity(item));
  }

  async findOne(code: string): Promise<PromoCodeResponseDto> {
    const normalizedCode = normalizeCode(code);
    const promoCode = await this.prisma.promoCode.findUnique({
      where: { code: normalizedCode },
    });

    if (!promoCode) {
      throw new NotFoundException(
        `Promo code "${normalizedCode}" was not found`,
      );
    }

    return PromoCodeResponseDto.fromEntity(promoCode);
  }
}
