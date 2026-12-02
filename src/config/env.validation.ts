const REQUIRED_ENV_KEYS = [
  'EPIC_FHIR_BASE_URL',
  'EPIC_AUTHORIZE_URL',
  'EPIC_TOKEN_URL',
  'EPIC_SMART_REDIRECT_URI',
  'EPIC_BACKEND_PRIVATE_KEY_PATH',
] as const;

// EPIC_SMART_CLIENT_ID and EPIC_BACKEND_CLIENT_ID are intentionally not
// required yet: the apps are not registered with Epic.

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const missing = REQUIRED_ENV_KEYS.filter((key) => {
    const value = config[key];
    return typeof value !== 'string' || value.trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    );
  }

  return config;
}
