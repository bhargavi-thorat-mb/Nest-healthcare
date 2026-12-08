import { Test, TestingModule } from '@nestjs/testing';
import { BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync, KeyObject, verify } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackendAuthService } from './backend-auth.service';
import { EpicConfig } from '../../config/epic.config';
import { EpicTokenResponse } from '../interfaces/epic-token-response.interface';

function decodePart(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('BackendAuthService', () => {
  let service: BackendAuthService;
  let publicKey: KeyObject;
  let tempDir: string;
  let epicConfig: EpicConfig;

  beforeAll(() => {
    const keyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
    publicKey = keyPair.publicKey;

    tempDir = mkdtempSync(join(tmpdir(), 'backend-auth-test-'));
    const privateKeyPath = join(tempDir, 'private.pem');
    writeFileSync(
      privateKeyPath,
      keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    );

    epicConfig = {
      fhirBaseUrl: 'https://epic.test/fhir',
      authorizeUrl: 'https://epic.test/oauth2/authorize',
      tokenUrl: 'https://epic.test/oauth2/token',
      smart: {
        clientId: 'test-smart-client',
        clientSecret: 'test-smart-secret',
        redirectUri: 'http://localhost:3000/auth/callback',
      },
      backend: {
        clientId: 'test-backend-client',
        keyId: 'test-key-1',
        privateKeyPath,
      },
    };
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BackendAuthService,
        {
          provide: ConfigService,
          useValue: { getOrThrow: jest.fn().mockReturnValue(epicConfig) },
        },
      ],
    }).compile();

    service = module.get<BackendAuthService>(BackendAuthService);
    service.onModuleInit();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createClientAssertion', () => {
    it('returns a string with 3 dot-separated parts', () => {
      const parts = service.createClientAssertion().split('.');
      expect(parts).toHaveLength(3);
      parts.forEach((part) => expect(part.length).toBeGreaterThan(0));
    });

    it('has a header with alg RS384, typ JWT and the configured kid', () => {
      const [header] = service.createClientAssertion().split('.');
      expect(decodePart(header)).toEqual({
        alg: 'RS384',
        typ: 'JWT',
        kid: 'test-key-1',
      });
    });

    it('has a payload with iss, sub, aud, jti and a 240s lifetime', () => {
      const [, payloadPart] = service.createClientAssertion().split('.');
      const payload = decodePart(payloadPart);

      expect(payload.iss).toBe('test-backend-client');
      expect(payload.sub).toBe('test-backend-client');
      expect(payload.aud).toBe('https://epic.test/oauth2/token');
      expect(typeof payload.jti).toBe('string');
      expect((payload.jti as string).length).toBeGreaterThan(0);
      expect(typeof payload.iat).toBe('number');
      expect((payload.exp as number) - (payload.iat as number)).toBe(240);
    });

    it('has a signature that verifies with the public key', () => {
      const [header, payload, signature] = service
        .createClientAssertion()
        .split('.');

      const valid = verify(
        'sha384',
        Buffer.from(`${header}.${payload}`),
        publicKey,
        Buffer.from(signature, 'base64url'),
      );
      expect(valid).toBe(true);
    });

    it('uses a different jti on each call', () => {
      const first = decodePart(service.createClientAssertion().split('.')[1]);
      const second = decodePart(service.createClientAssertion().split('.')[1]);
      expect(first.jti).not.toBe(second.jti);
    });
  });

  describe('requestToken', () => {
    const tokenResponse: EpicTokenResponse = {
      access_token: 'test-access-token',
      token_type: 'Bearer',
      expires_in: 3600,
      scope: 'system/Patient.read',
    };

    let fetchSpy: jest.SpiedFunction<typeof fetch>;
    let loggerErrorSpy: jest.SpiedFunction<Logger['error']>;

    beforeEach(() => {
      fetchSpy = jest.spyOn(global, 'fetch');
      // Silence expected error logs and let tests inspect them.
      loggerErrorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
    });

    afterEach(() => {
      fetchSpy.mockRestore();
      loggerErrorSpy.mockRestore();
    });

    it('sends a form-encoded POST to tokenUrl with the 3 fields', async () => {
      fetchSpy.mockResolvedValue(jsonResponse(tokenResponse, 200));

      await service.requestToken();

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, init] = fetchSpy.mock.calls[0];
      expect(url).toBe('https://epic.test/oauth2/token');
      expect(init?.method).toBe('POST');
      expect(init?.headers).toEqual({
        'Content-Type': 'application/x-www-form-urlencoded',
      });
      expect(init?.signal).toBeInstanceOf(AbortSignal);

      const body = init?.body as URLSearchParams;
      expect(body).toBeInstanceOf(URLSearchParams);
      expect(body.get('grant_type')).toBe('client_credentials');
      expect(body.get('client_assertion_type')).toBe(
        'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
      );
      expect(body.get('client_assertion')?.split('.')).toHaveLength(3);
    });

    it('returns the parsed token response on 200', async () => {
      fetchSpy.mockResolvedValue(jsonResponse(tokenResponse, 200));

      await expect(service.requestToken()).resolves.toEqual(tokenResponse);
    });

    it('throws BadGatewayException on 401 and does not log the JWT', async () => {
      fetchSpy.mockResolvedValue(
        jsonResponse(
          { error: 'invalid_client', error_description: 'bad assertion' },
          401,
        ),
      );

      await expect(service.requestToken()).rejects.toBeInstanceOf(
        BadGatewayException,
      );

      expect(loggerErrorSpy).toHaveBeenCalledTimes(1);
      const logged = String(loggerErrorSpy.mock.calls[0][0]);
      expect(logged).toContain('status=401');
      expect(logged).toContain('invalid_client');
      expect(logged).toContain('bad assertion');

      const body = fetchSpy.mock.calls[0][1]?.body as URLSearchParams;
      const assertion = body.get('client_assertion') as string;
      expect(logged).not.toContain(assertion);
    });

    it('throws BadGatewayException when fetch rejects', async () => {
      fetchSpy.mockRejectedValue(new Error('network down'));

      await expect(service.requestToken()).rejects.toBeInstanceOf(
        BadGatewayException,
      );
      expect(String(loggerErrorSpy.mock.calls[0][0])).toContain(
        'network down',
      );
    });
  });

  describe('getAccessToken', () => {
    it('returns the access_token from requestToken', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(
        jsonResponse(
          {
            access_token: 'test-access-token',
            token_type: 'Bearer',
            expires_in: 3600,
            scope: 'system/Patient.read',
          },
          200,
        ),
      );

      try {
        await expect(service.getAccessToken()).resolves.toBe(
          'test-access-token',
        );
      } finally {
        fetchSpy.mockRestore();
      }
    });
  });
});
