/** Only the local Vite origin may authorize until the shared-origin audit is resolved. */
export const LOCAL_REDIRECT = "http://127.0.0.1:5173/playlist-forge/";
export const PRIVATE_SCOPES = [
  "playlist-modify-private",
  "playlist-read-private",
] as const;
export const PRIVACY_REPAIR_SCOPE = "playlist-modify-public";
export const REQUESTED_SCOPES = [...PRIVATE_SCOPES, PRIVACY_REPAIR_SCOPE];

export interface OAuthConfig {
  clientId: string;
  redirectUri: string;
}

export function localConfig(
  dev: boolean,
  href: string,
  clientId: unknown,
): OAuthConfig | null {
  const url = new URL(href);
  if (
    !dev ||
    url.origin + url.pathname !== LOCAL_REDIRECT ||
    typeof clientId !== "string" ||
    !/^[a-zA-Z0-9]{32}$/.test(clientId)
  )
    return null;
  return { clientId, redirectUri: LOCAL_REDIRECT };
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function randomSecret(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return base64Url(new Uint8Array(digest));
}

export function authorizeUrl(
  config: OAuthConfig,
  state: string,
  challenge: string,
): string {
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    redirect_uri: config.redirectUri,
    scope: REQUESTED_SCOPES.join(" "),
    state,
    code_challenge_method: "S256",
    code_challenge: challenge,
  }).toString();
  return url.href;
}
