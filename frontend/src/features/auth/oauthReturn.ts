import { MAX_TRACKS, type PlaylistDraft, type Track } from "../../domain/track";
import type { OAuthConfig } from "./pkce";

export const RETURN_KEY = "playlist-forge.oauth-return.v1";
export const RETURN_TTL = 10 * 60 * 1000;
const MAX_RETURN_CHARS = 2_500_000;
const secretPattern = /^[A-Za-z0-9_-]{43}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
const isString = (value: unknown): value is string => typeof value === "string";
const isId = (value: unknown): value is string =>
  isString(value) && value.length > 0 && value.length <= 128;
const isPositiveInt = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

/** Validate and copy only approved fields. Never trust a stored object or its prototype. */
export function validatedDraft(value: unknown): PlaylistDraft | null {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    !isString(value.name) ||
    value.visibility !== "private" ||
    value.currentStep !== "destination" ||
    !isPositiveInt(value.revision) ||
    !Array.isArray(value.tracks) ||
    value.tracks.length === 0 ||
    value.tracks.length > MAX_TRACKS ||
    (value.description !== undefined && !isString(value.description))
  )
    return null;
  const ids = new Set<string>();
  const tracks: Track[] = [];
  for (const track of value.tracks) {
    if (
      !isRecord(track) ||
      !isId(track.id) ||
      ids.has(track.id) ||
      !isString(track.title) ||
      !track.title.trim() ||
      (track.source !== "text" &&
        track.source !== "csv" &&
        track.source !== "manual") ||
      (track.sourceRow !== undefined && !isPositiveInt(track.sourceRow))
    )
      return null;
    const clean: Track = {
      id: track.id,
      title: track.title,
      source: track.source,
    };
    for (const field of [
      "artist",
      "album",
      "version",
      "originalText",
    ] as const) {
      const fieldValue = track[field];
      if (fieldValue !== undefined) {
        if (!isString(fieldValue)) return null;
        clean[field] = fieldValue;
      }
    }
    if (track.sourceRow !== undefined) clean.sourceRow = track.sourceRow;
    tracks.push(clean);
    ids.add(clean.id);
  }
  return {
    id: value.id,
    name: value.name,
    visibility: "private",
    currentStep: "destination",
    revision: value.revision,
    tracks,
    ...(value.description === undefined
      ? {}
      : { description: value.description }),
  };
}

export interface ReturnTransaction {
  config: OAuthConfig;
  createdAt: number;
  state: string;
  verifier: string;
  draft: PlaylistDraft;
}
export type ReturnError = "cancelled" | "invalidReturn" | "storage" | "denied";
export type OAuthReturn = {
  draft?: PlaylistDraft;
  code?: string;
  verifier?: string;
  error?: ReturnError;
};

export function storeReturn(
  storage: Storage,
  transaction: ReturnTransaction,
): void {
  const draft = validatedDraft(transaction.draft);
  if (!draft) throw new Error("invalid draft");
  const encoded = JSON.stringify({ ...transaction, draft });
  if (encoded.length > MAX_RETURN_CHARS) throw new Error("draft too large");
  storage.setItem(RETURN_KEY, encoded);
  if (storage.getItem(RETURN_KEY) !== encoded)
    throw new Error("storage unavailable");
}

export function clearReturn(storage: Storage): void {
  try {
    storage.removeItem(RETURN_KEY);
  } catch {
    /* blocked storage */
  }
}

function readTransaction(
  raw: string,
  config: OAuthConfig,
  now: number,
): ReturnTransaction | null {
  if (raw.length > MAX_RETURN_CHARS) return null;
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    !isRecord(value.config) ||
    value.config.clientId !== config.clientId ||
    value.config.redirectUri !== config.redirectUri ||
    !isString(value.state) ||
    !secretPattern.test(value.state) ||
    !isString(value.verifier) ||
    !secretPattern.test(value.verifier) ||
    typeof value.createdAt !== "number" ||
    !Number.isSafeInteger(value.createdAt) ||
    now < value.createdAt ||
    now - value.createdAt >= RETURN_TTL
  )
    return null;
  const draft = validatedDraft(value.draft);
  return draft
    ? {
        config,
        draft,
        createdAt: value.createdAt,
        state: value.state,
        verifier: value.verifier,
      }
    : null;
}

/** Called exactly once at startup, before React and before any HTTP request. */
export function consumeReturn(
  config: OAuthConfig | null,
  href: string,
  storage: Storage,
  replaceUrl: (url: string) => void,
  now = Date.now(),
): OAuthReturn {
  const url = new URL(href);
  const keys = ["code", "state", "error", "error_description", "error_uri"];
  const callback = keys.some((key) => url.searchParams.has(key));
  const code = url.searchParams.getAll("code");
  const state = url.searchParams.getAll("state");
  const error = url.searchParams.getAll("error");
  // No code, state or provider error text remains in the URL or history entry.
  if (callback) {
    for (const key of keys) url.searchParams.delete(key);
    try {
      replaceUrl(url.pathname + url.search + url.hash);
    } catch {
      clearReturn(storage);
      return { error: "invalidReturn" };
    }
  }
  let raw: string | null;
  try {
    raw = storage.getItem(RETURN_KEY);
    if (raw !== null) storage.removeItem(RETURN_KEY); // consume before exchange
  } catch {
    return callback || config ? { error: "storage" } : {};
  }
  if (!config) return callback ? { error: "invalidReturn" } : {};
  if (!raw) return callback ? { error: "invalidReturn" } : {};
  let tx: ReturnTransaction | null;
  try {
    tx = readTransaction(raw, config, now);
  } catch {
    tx = null;
  }
  if (!tx) return { error: "invalidReturn" };
  if (!callback) return { draft: tx.draft, error: "cancelled" };
  if (state.length !== 1 || state[0] !== tx.state)
    return { error: "invalidReturn" };
  if (error.length === 1 && code.length === 0)
    return {
      draft: tx.draft,
      error: error[0] === "access_denied" ? "denied" : "invalidReturn",
    };
  if (
    error.length ||
    code.length !== 1 ||
    !code[0] ||
    code[0].length > 4096 ||
    /[^\x21-\x7e]/u.test(code[0])
  )
    return { draft: tx.draft, error: "invalidReturn" };
  return { draft: tx.draft, code: code[0], verifier: tx.verifier };
}
