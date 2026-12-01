import { Test, TestingModule } from '@nestjs/testing';
import { ActivationsController } from './activations.controller';
import { ActivationsService } from './activations.service';
import { ActivationResponseDto } from './dto/activation-response.dto';

describe('ActivationsController', () => {
  const service = {
    activate: jest.fn(),
  };
  let controller: ActivationsController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ActivationsController],
      providers: [{ provide: ActivationsService, useValue: service }],
    }).compile();

    controller = module.get<ActivationsController>(ActivationsController);
  });

  it('delegates activation to the service', async () => {
    const dto = { code: 'SUMMER20', email: 'user@example.com' };
    const activation = { email: 'user@example.com' } as ActivationResponseDto;
    service.activate.mockResolvedValue(activation);

    await expect(controller.activate(dto)).resolves.toBe(activation);
    expect(service.activate).toHaveBeenCalledWith(dto);
  });
});
