import { Controller, Get, Query } from '@nestjs/common';
import { SmartAuthService } from './services/smart-auth.service';
import { EpicTokenResponse } from './interfaces/epic-token-response.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly smartAuthService: SmartAuthService) {}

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
}
