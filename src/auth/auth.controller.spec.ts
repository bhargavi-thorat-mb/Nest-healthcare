import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { SmartAuthService } from './services/smart-auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: SmartAuthService,
          useValue: { buildAuthorizeUrl: jest.fn(), exchangeCode: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
