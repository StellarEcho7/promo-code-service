import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ActivationsService } from './activations.service';
import { ActivationResponseDto } from './dto/activation-response.dto';
import { CreateActivationDto } from './dto/create-activation.dto';

@ApiTags('activations')
@Controller('activations')
export class ActivationsController {
  constructor(private readonly activationsService: ActivationsService) {}

  @Post()
  @ApiOperation({ summary: 'Activate a promo code by email' })
  @ApiCreatedResponse({ type: ActivationResponseDto })
  @ApiNotFoundResponse({ description: 'Promo code not found' })
  @ApiConflictResponse({
    description:
      'The email has already activated this code or the activation limit is reached',
  })
  @ApiGoneResponse({ description: 'Promo code has expired' })
  activate(@Body() dto: CreateActivationDto): Promise<ActivationResponseDto> {
    return this.activationsService.activate(dto);
  }
}
