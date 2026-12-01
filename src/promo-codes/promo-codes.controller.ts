import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { PromoCodeResponseDto } from './dto/promo-code-response.dto';
import { PromoCodesService } from './promo-codes.service';

@ApiTags('promo-codes')
@Controller('promo-codes')
export class PromoCodesController {
  constructor(private readonly promoCodesService: PromoCodesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a promo code' })
  @ApiCreatedResponse({ type: PromoCodeResponseDto })
  @ApiConflictResponse({
    description: 'A promo code with the same code already exists',
  })
  create(@Body() dto: CreatePromoCodeDto): Promise<PromoCodeResponseDto> {
    return this.promoCodesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all promo codes, newest first' })
  @ApiOkResponse({ type: [PromoCodeResponseDto] })
  findAll(): Promise<PromoCodeResponseDto[]> {
    return this.promoCodesService.findAll();
  }

  @Get(':code')
  @ApiOperation({ summary: 'Get a promo code by code (case-insensitive)' })
  @ApiParam({ name: 'code', example: 'SUMMER20' })
  @ApiOkResponse({ type: PromoCodeResponseDto })
  @ApiNotFoundResponse({ description: 'Promo code not found' })
  findOne(@Param('code') code: string): Promise<PromoCodeResponseDto> {
    return this.promoCodesService.findOne(code);
  }
}
