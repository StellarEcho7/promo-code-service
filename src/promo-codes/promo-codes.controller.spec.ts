import { Test, TestingModule } from '@nestjs/testing';
import { PromoCodesController } from './promo-codes.controller';
import { PromoCodesService } from './promo-codes.service';
import { PromoCodeResponseDto } from './dto/promo-code-response.dto';

describe('PromoCodesController', () => {
  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
  };
  let controller: PromoCodesController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PromoCodesController],
      providers: [{ provide: PromoCodesService, useValue: service }],
    }).compile();

    controller = module.get<PromoCodesController>(PromoCodesController);
  });

  it('delegates creation to the service', async () => {
    const dto = {
      code: 'SUMMER20',
      discountPercent: 20,
      activationLimit: 100,
      expiresAt: '2027-01-01T00:00:00.000Z',
    };
    const created = { code: 'SUMMER20' } as PromoCodeResponseDto;
    service.create.mockResolvedValue(created);

    await expect(controller.create(dto)).resolves.toBe(created);
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('delegates listing to the service', async () => {
    service.findAll.mockResolvedValue([]);

    await expect(controller.findAll()).resolves.toEqual([]);
  });

  it('delegates lookup to the service', async () => {
    const found = { code: 'SUMMER20' } as PromoCodeResponseDto;
    service.findOne.mockResolvedValue(found);

    await expect(controller.findOne('summer20')).resolves.toBe(found);
    expect(service.findOne).toHaveBeenCalledWith('summer20');
  });
});
