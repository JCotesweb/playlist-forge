import { playlistGateway } from "../playlists/playlistApi";
import {
  PlaylistFailure,
  PlaylistOperation,
  validPlan,
  type PlaylistPlan,
  type PlaylistResult,
} from "../playlists/playlistService";
import {
  parseSearch,
  searchUrl,
  type SpotifyTrack,
} from "../matching/spotifySearch";
import type { Track, PlaylistDraft } from "../../domain/track";
import {
  authorizeUrl,
  challengeFor,
  PRIVATE_SCOPES,
  PRIVACY_REPAIR_SCOPE,
  randomSecret,
  type OAuthConfig,
} from "./pkce";
import {
  clearReturn,
  storeReturn,
  type OAuthReturn,
  type ReturnError,
} from "./oauthReturn";

type Failure =
  | ReturnError
  | "network"
  | "token"
  | "scopes"
  | "forbidden"
  | "limited"
  | "quota"
  | "unauthorized"
  | "profile"
  | "search"
  | "playlist";
export type AuthView = {
  status:
    "idle" | "preparing" | "redirecting" | "checking" | "connected" | "error";
  error?: Failure;
  name?: string;
  searching?: boolean;
  playlistBusy?: boolean;
  playlist?: PlaylistResult;
};
interface Session {
  access: string;
  refresh: string;
  expiresAt: number;
  scopes: string[];
}
interface Dependencies {
  storage: Storage;
  navigate: (url: string) => void;
  request: typeof fetch;
  now: () => number;
}

const TOKEN = "https://accounts.spotify.com/api/token";
const PROFILE = "https://api.spotify.com/v1/me";
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
const isToken = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length > 0 &&
  value.length <= 8192 &&
  !/[^\x21-\x7e]/u.test(value);
export class AuthFailure extends Error {
  constructor(readonly reason: Failure) {
    super(reason);
  }
}

function parseSession(
  value: unknown,
  now: number,
  previous?: Session,
): Session {
  if (
    !isRecord(value) ||
    !isToken(value.access_token) ||
    typeof value.token_type !== "string" ||
    value.token_type.toLowerCase() !== "bearer" ||
    typeof value.expires_in !== "number" ||
    !Number.isSafeInteger(value.expires_in) ||
    value.expires_in <= 0 ||
    value.expires_in > 86400
  )
    throw new AuthFailure("token");
  const refresh =
    value.refresh_token === undefined ? previous?.refresh : value.refresh_token;
  if (!isToken(refresh)) throw new AuthFailure("token");
  if (value.scope !== undefined && typeof value.scope !== "string")
    throw new AuthFailure("scopes");
  const scopes =
    typeof value.scope === "string"
      ? value.scope.split(/\s+/u).filter(Boolean)
      : (previous?.scopes ?? []);
  if (!PRIVATE_SCOPES.every((scope) => scopes.includes(scope)))
    throw new AuthFailure("scopes");
  return {
    access: value.access_token,
    refresh,
    expiresAt: now + value.expires_in * 1000,
    scopes,
  };
}

/** Tokens and profile exist only in this object in memory, never in React props, storage or logs. */
export class SpotifyAuth {
  #session: Session | null = null;
  #userId: string | null = null;
  #playlist: PlaylistOperation | null = null;
  #playlistBusy = false;
  #view: AuthView = { status: "idle" };
  #listeners = new Set<() => void>();
  #generation = 0;
  #controller: AbortController | null = null;
  #retryAt = 0;
  #quotaExhausted = false;
  #resumeUsed = false;
  constructor(
    private readonly config: OAuthConfig,
    private readonly deps: Dependencies,
  ) {}
  getSnapshot = (): AuthView => this.#view;
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  #publish(view: AuthView) {
    // Keep an attempted write outcome visible even if access is rejected.
    const { playlist: _playlist, playlistBusy: _busy, ...base } = view;
    void _playlist;
    void _busy;
    this.#view = {
      ...base,
      ...(this.#playlist ? { playlist: this.#playlist.result } : {}),
      ...(this.#playlistBusy ? { playlistBusy: true } : {}),
    };
    this.#listeners.forEach((listener) => listener());
  }
  #busy() {
    return ["preparing", "redirecting", "checking"].includes(this.#view.status);
  }
  #allowed() {
    if (this.#quotaExhausted) {
      this.#publish({ status: "error", error: "quota" });
      return false;
    }
    if (this.deps.now() < this.#retryAt) {
      this.#publish({ status: "error", error: "limited" });
      return false;
    }
    return true;
  }
  disconnect = () => {
    ++this.#generation;
    this.#controller?.abort();
    this.#controller = null;
    this.#session = null;
    this.#userId = null;
    this.#playlist = null;
    this.#playlistBusy = false;
    clearReturn(this.deps.storage);
    this.#publish({ status: "idle" });
  };
  async begin(draft: PlaylistDraft) {
    if (this.#busy() || this.#view.status === "connected" || !this.#allowed())
      return;
    const generation = ++this.#generation;
    this.#publish({ status: "preparing" });
    try {
      const state = randomSecret();
      const verifier = randomSecret();
      const challenge = await challengeFor(verifier);
      if (generation !== this.#generation) return;
      storeReturn(this.deps.storage, {
        config: this.config,
        createdAt: this.deps.now(),
        state,
        verifier,
        draft,
      });
      this.#publish({ status: "redirecting" });
      this.deps.navigate(authorizeUrl(this.config, state, challenge));
    } catch {
      if (generation === this.#generation) {
        clearReturn(this.deps.storage);
        this.#publish({ status: "error", error: "storage" });
      }
    }
  }
  async resume(result: OAuthReturn) {
    if (this.#resumeUsed) return;
    this.#resumeUsed = true;
    if (result.error) {
      this.#publish({ status: "error", error: result.error });
      return;
    }
    if (!result.code || !result.verifier || !this.#allowed()) return;
    await this.#run(async (signal, generation) => {
      const session = await this.#token(
        new URLSearchParams({
          grant_type: "authorization_code",
          client_id: this.config.clientId,
          code: result.code!,
          redirect_uri: this.config.redirectUri,
          code_verifier: result.verifier!,
        }),
        signal,
      );
      await this.#verify(session, signal, generation);
    });
  }
  /** Used only by explicit verification; refresh early, and retry a 401 at most once. */
  async checkAccess() {
    if (this.#busy() || this.#controller || !this.#session || !this.#allowed())
      return;
    const session = this.#session;
    await this.#run(async (signal, generation) => {
      await this.#verify(session, signal, generation);
    });
  }
  /** Only authenticated, read-only Search. Tokens never leave this service. */
  async searchTracks(
    track: Track,
    external: AbortSignal,
  ): Promise<SpotifyTrack[]> {
    if (this.#quotaExhausted) throw new AuthFailure("quota");
    if (this.deps.now() < this.#retryAt) throw new AuthFailure("limited");
    if (!this.#session || this.#view.status !== "connected")
      throw new AuthFailure("unauthorized");
    if (this.#controller || external.aborted) throw new AuthFailure("network");
    let url: string;
    try {
      url = searchUrl(track);
    } catch {
      throw new AuthFailure("search");
    }
    const generation = ++this.#generation;
    const controller = new AbortController();
    this.#controller = controller;
    const cancel = () => controller.abort();
    external.addEventListener("abort", cancel, { once: true });
    const signal = controller.signal;
    const timeout = setTimeout(cancel, 20000);
    this.#publish({ ...this.#view, searching: true });
    try {
      let session = this.#session;
      const expired = session.expiresAt <= this.deps.now() + 60000;
      const refresh = async () => {
        session = await this.#refresh(session, signal);
        if (generation !== this.#generation || signal.aborted)
          throw new AuthFailure("network");
        this.#session = session;
      };
      if (expired) await refresh();
      const request = () =>
        this.#request(
          url,
          {
            method: "GET",
            headers: { Authorization: "Bearer " + session.access },
          },
          signal,
        );
      let response = await request();
      if (response.status === 401 && !expired) {
        await refresh();
        response = await request();
      }
      await this.#checkStatus(response, "search");
      let results: SpotifyTrack[];
      try {
        results = parseSearch(await response.json());
      } catch {
        throw new AuthFailure("search");
      }
      if (generation !== this.#generation || signal.aborted)
        throw new AuthFailure("network");
      return results;
    } catch (error) {
      const failure =
        error instanceof AuthFailure ? error : new AuthFailure("network");
      if (
        generation === this.#generation &&
        ["unauthorized", "forbidden", "token", "scopes"].includes(
          failure.reason,
        )
      ) {
        this.#session = null;
        this.#publish({ status: "error", error: failure.reason });
      }
      throw failure;
    } finally {
      clearTimeout(timeout);
      external.removeEventListener("abort", cancel);
      if (generation === this.#generation) {
        this.#controller = null;
        if (this.#view.status === "connected")
          this.#publish({ status: "connected", name: this.#view.name });
      }
    }
  }
  /** Create exactly one private playlist after an explicit UI confirmation. */
  async createPrivatePlaylist(plan: PlaylistPlan) {
    if (
      this.#playlist ||
      this.#controller ||
      !this.#session ||
      this.#view.status !== "connected" ||
      !this.#userId ||
      !validPlan(plan)
    )
      return;
    const operation = new PlaylistOperation(plan, () => {
      if (this.#playlist === operation) this.#publish(this.#view);
    });
    this.#playlist = operation;
    await this.#runPlaylist("start");
  }
  async checkCreatedPlaylist() {
    await this.#runPlaylist("check");
  }
  async resumeCreatedPlaylist() {
    await this.#runPlaylist("resume");
  }
  clearCompletedPlaylist() {
    if (
      this.#controller ||
      !this.#playlist ||
      !["success", "failed"].includes(this.#playlist.result.status)
    )
      return;
    this.#playlist = null;
    this.#publish(this.#view);
  }

  async #runPlaylist(action: "start" | "check" | "resume") {
    const operation = this.#playlist;
    if (
      !operation ||
      this.#controller ||
      !this.#session ||
      this.#view.status !== "connected" ||
      !this.#userId ||
      (action !== "start" && !operation.result.id)
    )
      return;
    const generation = ++this.#generation;
    const controller = new AbortController();
    this.#controller = controller;
    this.#playlistBusy = true;
    this.#publish(this.#view);
    try {
      const gateway = playlistGateway(
        (url, method, body, privacyRepair) =>
          this.#playlistRequest(
            url,
            method,
            body,
            controller.signal,
            generation,
            privacyRepair,
          ),
        this.#userId,
        this.#session.scopes.includes(PRIVACY_REPAIR_SCOPE),
      );
      await operation[action](gateway);
    } finally {
      if (generation === this.#generation) {
        this.#controller = null;
        this.#playlistBusy = false;
        this.#publish(this.#view);
      }
    }
  }

  /** Never replay a write; a GET can refresh and retry a 401 once. */
  async #playlistRequest(
    url: string,
    method: "GET" | "POST" | "PUT",
    body: unknown,
    operationSignal: AbortSignal,
    generation: number,
    privacyRepair = false,
  ): Promise<unknown> {
    const ensure = () => {
      if (
        generation !== this.#generation ||
        operationSignal.aborted ||
        !this.#session ||
        this.#view.status !== "connected"
      )
        throw new PlaylistFailure("unauthorized", true);
      if (this.#quotaExhausted) throw new PlaylistFailure("quota", true);
      if (this.deps.now() < this.#retryAt)
        throw new PlaylistFailure("limited", true);
      return this.#session;
    };
    let session = ensure();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    operationSignal.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, 20000);
    const signal = controller.signal;
    let dispatched = false;
    let response: Response | undefined;
    try {
      const refresh = async () => {
        session = await this.#refresh(session, signal);
        ensure();
        if (signal.aborted) throw new AuthFailure("network");
        this.#session = session;
      };
      const expired = session.expiresAt <= this.deps.now() + 60000;
      if (expired) await refresh();
      const request = () => {
        ensure();
        if (signal.aborted) throw new AuthFailure("network");
        if (
          method === "PUT" &&
          (!privacyRepair || !session.scopes.includes(PRIVACY_REPAIR_SCOPE))
        )
          throw new PlaylistFailure("privacyPermission", true);
        dispatched = true;
        return this.#request(
          url,
          {
            method,
            headers: {
              Authorization: "Bearer " + session.access,
              ...(method !== "GET"
                ? { "Content-Type": "application/json" }
                : {}),
            },
            ...(method !== "GET" ? { body: JSON.stringify(body) } : {}),
          },
          signal,
        );
      };
      response = await request();
      if (method === "GET" && response.status === 401 && !expired) {
        await refresh();
        response = await request();
      }
      await this.#checkStatus(response, "playlist");
      if (method === "PUT") {
        if (![200, 204].includes(response.status))
          throw new AuthFailure("playlist");
        ensure();
        if (signal.aborted) throw new AuthFailure("network");
        return undefined;
      }
      if (response.status !== (method === "POST" ? 201 : 200))
        throw new AuthFailure("playlist");
      const value: unknown = await response.json();
      ensure();
      if (signal.aborted) throw new AuthFailure("network");
      return value;
    } catch (error) {
      // A late successful response after cancellation must not be used or replayed.
      const reason =
        error instanceof AuthFailure || error instanceof PlaylistFailure
          ? error.reason
          : "network";
      if (
        generation === this.#generation &&
        !(privacyRepair && response?.status === 403) &&
        ["unauthorized", "forbidden", "token", "scopes"].includes(reason)
      ) {
        this.#session = null;
        this.#userId = null;
        this.#publish({ status: "error", error: reason as Failure });
      }
      const rejected =
        !dispatched ||
        Boolean(
          response && [400, 401, 403, 404, 429].includes(response.status),
        );
      throw new PlaylistFailure(reason, rejected);
    } finally {
      clearTimeout(timeout);
      operationSignal.removeEventListener("abort", cancel);
    }
  }
  async #run(
    operation: (signal: AbortSignal, generation: number) => Promise<void>,
  ) {
    const generation = ++this.#generation;
    const controller = new AbortController();
    this.#controller = controller;
    const timeout = setTimeout(() => controller.abort(), 20000);
    this.#publish({ status: "checking" });
    try {
      await operation(controller.signal, generation);
    } catch (error) {
      if (generation === this.#generation) {
        this.#session = null;
        this.#publish({
          status: "error",
          error: error instanceof AuthFailure ? error.reason : "network",
        });
      }
    } finally {
      clearTimeout(timeout);
      if (generation === this.#generation) this.#controller = null;
    }
  }
  async #request(url: string, init: RequestInit, signal: AbortSignal) {
    if (signal.aborted) throw new AuthFailure("network");
    return this.deps.request(url, {
      ...init,
      signal,
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
  }
  async #checkStatus(response: Response, reason: Failure) {
    if (response.status === 429) {
      const header = response.headers.get("Retry-After");
      const seconds = header && /^\d+$/.test(header) ? Number(header) : 60;
      this.#retryAt = this.deps.now() + Math.max(60, seconds) * 1000;
      const body: unknown = await response.json().catch(() => null);
      if (
        isRecord(body) &&
        isRecord(body.error) &&
        body.error.reason === "QUOTA_EXCEEDED"
      ) {
        this.#quotaExhausted = true;
        throw new AuthFailure("quota");
      }
      throw new AuthFailure("limited");
    }
    if (response.status === 403) throw new AuthFailure("forbidden");
    if (response.status === 401) throw new AuthFailure("unauthorized");
    if (!response.ok) throw new AuthFailure(reason);
  }
  async #token(body: URLSearchParams, signal: AbortSignal, previous?: Session) {
    const response = await this.#request(
      TOKEN,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
      signal,
    );
    await this.#checkStatus(response, "token");
    return parseSession(await response.json(), this.deps.now(), previous);
  }
  #refresh(session: Session, signal: AbortSignal) {
    return this.#token(
      new URLSearchParams({
        grant_type: "refresh_token",
        client_id: this.config.clientId,
        refresh_token: session.refresh,
      }),
      signal,
      session,
    );
  }
  #profile(session: Session, signal: AbortSignal) {
    return this.#request(
      PROFILE,
      { method: "GET", headers: { Authorization: "Bearer " + session.access } },
      signal,
    );
  }
  async #verify(session: Session, signal: AbortSignal, generation: number) {
    let current = session;
    const expired = current.expiresAt <= this.deps.now() + 60000;
    if (expired) current = await this.#refresh(current, signal);
    let response = await this.#profile(current, signal);
    if (response.status === 401 && !expired) {
      current = await this.#refresh(current, signal);
      response = await this.#profile(current, signal);
    }
    await this.#checkStatus(response, "profile");
    const profile: unknown = await response.json();
    if (
      !isRecord(profile) ||
      typeof profile.id !== "string" ||
      !profile.id.trim()
    )
      throw new AuthFailure("profile");
    if (generation !== this.#generation) return;
    if (signal.aborted) throw new AuthFailure("network");
    this.#session = current;
    this.#userId = profile.id;
    this.#publish({
      status: "connected",
      name:
        typeof profile.display_name === "string"
          ? profile.display_name.slice(0, 200)
          : undefined,
    });
  }
}
