import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { BackendAuthService } from './services/backend-auth.service';
import { SmartAuthService } from './services/smart-auth.service';

@Module({
  controllers: [AuthController],
  providers: [BackendAuthService, SmartAuthService],
  exports: [BackendAuthService],
})
export class AuthModule {}
