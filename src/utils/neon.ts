const authUrl = import.meta.env.VITE_NEON_AUTH_URL ?? "";
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL ?? "";

/** False when the build has no Neon URLs. The app then runs without accounts. */
export const accountsEnabled = Boolean(authUrl && dataApiUrl);

async function connect() {
  const { createClient } = await import("@neon/neon-js");
  return createClient({ auth: { url: authUrl }, dataApi: { url: dataApiUrl } });
}

let client: ReturnType<typeof connect> | undefined;

/**
 * The Neon client. The SDK is loaded on first use, so people without an account never
 * download it or contact Neon.
 */
export function getNeon(): ReturnType<typeof connect> {
  client ??= connect().catch((error: unknown) => {
    client = undefined; // Offline, for example. Try again on the next call.
    throw error;
  });
  return client;
}
