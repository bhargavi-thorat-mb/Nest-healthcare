import { Injectable, NotImplementedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EpicTokenResponse } from '../interfaces/epic-token-response.interface';

@Injectable()
export class SmartAuthService {
  constructor(private readonly configService: ConfigService) {}

  buildAuthorizeUrl(): string {
    throw new NotImplementedException();
  }

  exchangeCode(code: string, state: string): Promise<EpicTokenResponse> {
    throw new NotImplementedException();
  }
}
