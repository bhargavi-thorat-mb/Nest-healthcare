import { registerAs } from '@nestjs/config';

export interface EpicConfig {
  fhirBaseUrl: string;
  authorizeUrl: string;
  tokenUrl: string;
  smart: {
    clientId: string | undefined;
    redirectUri: string;
  };
  backend: {
    clientId: string | undefined;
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
      // Optional until the SMART app is registered with Epic.
      clientId: process.env.EPIC_SMART_CLIENT_ID || undefined,
      redirectUri: process.env.EPIC_SMART_REDIRECT_URI as string,
    },
    backend: {
      // Optional until the backend app is registered with Epic.
      clientId: process.env.EPIC_BACKEND_CLIENT_ID || undefined,
      privateKeyPath: process.env.EPIC_BACKEND_PRIVATE_KEY_PATH as string,
    },
  }),
);
