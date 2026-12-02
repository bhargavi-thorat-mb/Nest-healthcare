import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync, KeyObject, verify } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackendAuthService } from './backend-auth.service';
import { EpicConfig } from '../../config/epic.config';

function decodePart(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<
    string,
    unknown
  >;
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
});
