import {
  Injectable,
  NotImplementedException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPrivateKey, KeyObject, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EpicConfig } from '../../config/epic.config';

const ASSERTION_LIFETIME_SECONDS = 240;

@Injectable()
export class BackendAuthService implements OnModuleInit {
  private epic: EpicConfig;
  private privateKey: KeyObject;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    this.epic = this.configService.getOrThrow<EpicConfig>('epic');
    // Fail fast: throws if the key file is missing or not a valid private key.
    const pem = readFileSync(this.epic.backend.privateKeyPath, 'utf8');
    this.privateKey = createPrivateKey(pem);
  }

  createClientAssertion(): string {
    const { clientId, keyId } = this.epic.backend;
    const now = Math.floor(Date.now() / 1000);

    const header = { alg: 'RS384', typ: 'JWT', kid: keyId };
    const payload = {
      iss: clientId,
      sub: clientId,
      aud: this.epic.tokenUrl,
      jti: randomUUID(),
      iat: now,
      exp: now + ASSERTION_LIFETIME_SECONDS,
    };

    const signingInput = `${toBase64Url(header)}.${toBase64Url(payload)}`;
    const signature = sign(
      'sha384',
      Buffer.from(signingInput),
      this.privateKey,
    ).toString('base64url');

    return `${signingInput}.${signature}`;
  }

  getAccessToken(): Promise<string> {
    throw new NotImplementedException();
  }
}

function toBase64Url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
