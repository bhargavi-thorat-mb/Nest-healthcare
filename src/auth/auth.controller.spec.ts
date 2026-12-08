import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { SmartAuthService } from './services/smart-auth.service';
import { BackendAuthService } from './services/backend-auth.service';
import { EpicTokenResponse } from './interfaces/epic-token-response.interface';

describe('AuthController', () => {
  let controller: AuthController;
  let backendAuthService: { requestToken: jest.Mock };

  beforeEach(async () => {
    backendAuthService = { requestToken: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: SmartAuthService,
          useValue: { buildAuthorizeUrl: jest.fn(), exchangeCode: jest.fn() },
        },
        { provide: BackendAuthService, useValue: backendAuthService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /auth/backend/test', () => {
    it('returns token metadata without the access_token', async () => {
      const tokenResponse: EpicTokenResponse = {
        access_token: 'secret-access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'system/Patient.read',
      };
      backendAuthService.requestToken.mockResolvedValue(tokenResponse);

      const result = await controller.backendTest();

      expect(result).toEqual({
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'system/Patient.read',
      });
      expect(result).not.toHaveProperty('access_token');
      expect(JSON.stringify(result)).not.toContain('secret-access-token');
    });
  });
});
