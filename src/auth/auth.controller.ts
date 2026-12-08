import { Controller, Get, Query } from '@nestjs/common';
import { SmartAuthService } from './services/smart-auth.service';
import { BackendAuthService } from './services/backend-auth.service';
import { EpicTokenResponse } from './interfaces/epic-token-response.interface';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly smartAuthService: SmartAuthService,
    private readonly backendAuthService: BackendAuthService,
  ) {}

  @Get('login')
  login(): string {
    return this.smartAuthService.buildAuthorizeUrl();
  }

  @Get('callback')
  callback(
    @Query('code') code: string,
    @Query('state') state: string,
  ): Promise<EpicTokenResponse> {
    return this.smartAuthService.exchangeCode(code, state);
  }

  // TEMPORARY: remove in Phase E
  @Get('backend/test')
  async backendTest(): Promise<
    Pick<EpicTokenResponse, 'token_type' | 'expires_in' | 'scope'>
  > {
    const { token_type, expires_in, scope } =
      await this.backendAuthService.requestToken();
    return { token_type, expires_in, scope };
  }
}
