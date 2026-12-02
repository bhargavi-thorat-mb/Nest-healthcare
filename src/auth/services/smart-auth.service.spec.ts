import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmartAuthService } from './smart-auth.service';

describe('SmartAuthService', () => {
  let service: SmartAuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmartAuthService,
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = module.get<SmartAuthService>(SmartAuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
