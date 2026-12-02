import { registerAs } from '@nestjs/config';

export interface EpicConfig {
  fhirBaseUrl: string;
  authorizeUrl: string;
  tokenUrl: string;
  smart: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
  backend: {
    clientId: string;
    keyId: string;
    privateKeyPath: string;
  };
}

export default registerAs(
  'epic',
  (): EpicConfig => ({
    fhirBaseUrl: process.env.EPIC_FHIR_BASE_URL as string,
    authorizeUrl: process.env.EPIC_AUTHORIZE_URL as string,
    tokenUrl: process.env.EPIC_TOKEN_URL as string,
    smart: {
      clientId: process.env.EPIC_SMART_CLIENT_ID as string,
      clientSecret: process.env.EPIC_SMART_CLIENT_SECRET as string,
      redirectUri: process.env.EPIC_SMART_REDIRECT_URI as string,
    },
    backend: {
      clientId: process.env.EPIC_BACKEND_CLIENT_ID as string,
      keyId: process.env.EPIC_BACKEND_KEY_ID as string,
      privateKeyPath: process.env.EPIC_BACKEND_PRIVATE_KEY_PATH as string,
    },
  }),
);
