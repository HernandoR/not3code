// Fork-owned. The fork has no relay (T3 Connect) and uploads no product data. This module names
// every build-time input that would point a build at upstream's hosted services, so the build
// config hook in scripts/lib/public-config.ts can drop them all, whatever .env says.

/**
 * Env keys that configure the hosted relay, its Clerk sign-in, or upstream's trace collectors.
 * Each `T3CODE_*` key also has `VITE_*` / `EXPO_PUBLIC_*` mirrors that the bundlers read directly.
 */
export const CLOUD_PUBLIC_ENV_KEYS = [
  "T3CODE_RELAY_URL",
  "VITE_T3CODE_RELAY_URL",
  "T3CODE_CLERK_PUBLISHABLE_KEY",
  "VITE_CLERK_PUBLISHABLE_KEY",
  "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY",
  "T3CODE_CLERK_JWT_TEMPLATE",
  "VITE_CLERK_JWT_TEMPLATE",
  "EXPO_PUBLIC_CLERK_JWT_TEMPLATE",
  "T3CODE_CLERK_CLI_OAUTH_CLIENT_ID",
  "VITE_CLERK_CLI_OAUTH_CLIENT_ID",
  "T3CODE_CLERK_PASSKEY_RP_DOMAINS",
  "T3CODE_MOBILE_OTLP_TRACES_URL",
  "EXPO_PUBLIC_OTLP_TRACES_URL",
  "T3CODE_MOBILE_OTLP_TRACES_DATASET",
  "EXPO_PUBLIC_OTLP_TRACES_DATASET",
  "T3CODE_MOBILE_OTLP_TRACES_TOKEN",
  "EXPO_PUBLIC_OTLP_TRACES_TOKEN",
  "T3CODE_RELAY_CLIENT_OTLP_TRACES_URL",
  "VITE_RELAY_OTLP_TRACES_URL",
  "T3CODE_RELAY_CLIENT_OTLP_TRACES_DATASET",
  "VITE_RELAY_OTLP_TRACES_DATASET",
  "T3CODE_RELAY_CLIENT_OTLP_TRACES_TOKEN",
  "VITE_RELAY_OTLP_TRACES_TOKEN",
  "T3CODE_TELEMETRY_KEY",
  "T3CODE_TELEMETRY_HOST",
] as const;

/** Returns `env` without any key in {@link CLOUD_PUBLIC_ENV_KEYS}. */
export function stripCloudPublicEnv<T extends Record<string, string | undefined>>(env: T): T {
  const result: Record<string, string | undefined> = { ...env };
  for (const key of CLOUD_PUBLIC_ENV_KEYS) delete result[key];
  return result as T;
}
