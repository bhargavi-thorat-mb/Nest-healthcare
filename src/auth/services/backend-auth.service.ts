import { Injectable, NotImplementedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class BackendAuthService {
  constructor(private readonly configService: ConfigService) {}

  getAccessToken(): Promise<string> {
    throw new NotImplementedException();
  }
}
