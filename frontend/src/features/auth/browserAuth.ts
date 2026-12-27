import { localConfig } from "./pkce";
import { consumeReturn, type OAuthReturn } from "./oauthReturn";
import { SpotifyAuth } from "./spotifyAuth";

/** Access storage inside guarded operations: the getter itself can fail. */
const storage: Storage = {
  get length() {
    return window.sessionStorage.length;
  },
  key: (index) => window.sessionStorage.key(index),
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
  clear: () => {
    throw new Error("Not supported");
  },
};

export function bootstrapAuth(): {
  auth: SpotifyAuth | null;
  result: OAuthReturn;
} {
  const config = localConfig(
    import.meta.env.DEV,
    window.location.href,
    import.meta.env.VITE_SPOTIFY_CLIENT_ID,
  );
  const result = consumeReturn(config, window.location.href, storage, (url) =>
    history.replaceState(null, "", url),
  );
  if (!config) return { auth: null, result };
  const auth = new SpotifyAuth(config, {
    storage,
    navigate: (url) => window.location.assign(url),
    request: window.fetch.bind(window),
    now: Date.now,
  });
  // A back/forward cache return must not keep the old redirecting state.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) auth.disconnect();
  });
  void auth.resume(result);
  return { auth, result };
}
