import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BackendAuthService } from './backend-auth.service';

describe('BackendAuthService', () => {
  let service: BackendAuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BackendAuthService,
        { provide: ConfigService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = module.get<BackendAuthService>(BackendAuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
