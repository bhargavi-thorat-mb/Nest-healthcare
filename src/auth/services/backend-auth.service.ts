import {
  BadGatewayException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPrivateKey, KeyObject, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EpicConfig } from '../../config/epic.config';
import { EpicTokenResponse } from '../interfaces/epic-token-response.interface';

const ASSERTION_LIFETIME_SECONDS = 240;
const TOKEN_REQUEST_TIMEOUT_MS = 10_000;
const CLIENT_ASSERTION_TYPE =
  'urn:ietf:params:oauth:client-assertion-type:jwt-bearer';

@Injectable()
export class BackendAuthService implements OnModuleInit {
  private readonly logger = new Logger(BackendAuthService.name);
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

  async requestToken(): Promise<EpicTokenResponse> {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_assertion_type: CLIENT_ASSERTION_TYPE,
      client_assertion: this.createClientAssertion(),
    });

    let response: Response;
    try {
      response = await fetch(this.epic.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(TOKEN_REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Epic token request failed: ${message}`);
      throw new BadGatewayException('Epic token request failed');
    }

    if (!response.ok) {
      const errorBody = await readJson(response);
      const error = stringField(errorBody, 'error');
      const description = stringField(errorBody, 'error_description');
      this.logger.error(
        `Epic token request failed: status=${response.status} ` +
          `error=${error ?? 'n/a'} error_description=${description ?? 'n/a'}`,
      );
      throw new BadGatewayException('Epic token request failed');
    }

    const tokenResponse = await readJson(response);
    if (tokenResponse === null) {
      this.logger.error(
        'Epic token request failed: response body was not valid JSON',
      );
      throw new BadGatewayException('Epic token request failed');
    }
    return tokenResponse as EpicTokenResponse;
  }

  async getAccessToken(): Promise<string> {
    const { access_token } = await this.requestToken();
    return access_token;
  }
}

function toBase64Url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function stringField(value: unknown, key: string): string | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const field = (value as Record<string, unknown>)[key];
  return typeof field === 'string' ? field : undefined;
}
