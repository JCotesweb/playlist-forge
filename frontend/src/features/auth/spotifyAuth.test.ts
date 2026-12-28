import { afterEach, expect, test, vi } from "vitest";
import {
  authorizeUrl,
  challengeFor,
  localConfig,
  LOCAL_REDIRECT,
  randomSecret,
} from "./pkce";
import {
  consumeReturn,
  RETURN_KEY,
  RETURN_TTL,
  storeReturn,
  validatedDraft,
} from "./oauthReturn";
import { SpotifyAuth } from "./spotifyAuth";
import type { PlaylistDraft } from "../../domain/track";

const config = { clientId: "a".repeat(32), redirectUri: LOCAL_REDIRECT };
const draft: PlaylistDraft = {
  id: "draft-1",
  name: "",
  visibility: "private",
  currentStep: "destination",
  revision: 1,
  tracks: [
    { id: "track-1", title: "Tema", artist: "Grupo", source: "text" },
    { id: "track-2", title: "Tema", source: "manual" },
  ],
};
const secrets = { state: "s".repeat(43), verifier: "v".repeat(43) };
const now = 1000000;
const tx = { config, createdAt: now, ...secrets, draft };
const callback = LOCAL_REDIRECT + "?code=abc&state=" + secrets.state;
afterEach(() => sessionStorage.clear());

test("local only config, fixed PKCE S256 endpoint and exact scopes", async () => {
  expect(localConfig(true, LOCAL_REDIRECT, config.clientId)).toEqual(config);
  for (const url of [
    "https://jcotesweb.github.io/playlist-forge/",
    "http://localhost:5173/playlist-forge/",
    "http://127.0.0.1:5173/",
  ])
    expect(localConfig(true, url, config.clientId)).toBeNull();
  expect(localConfig(false, LOCAL_REDIRECT, config.clientId)).toBeNull();
  expect(localConfig(true, LOCAL_REDIRECT, "")).toBeNull();
  expect(randomSecret()).toMatch(/^[a-zA-Z0-9_-]{43}$/);
  expect(randomSecret()).not.toBe(randomSecret());
  expect(
    await challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
  ).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  const url = new URL(authorizeUrl(config, secrets.state, "challenge"));
  expect(url.origin + url.pathname).toBe(
    "https://accounts.spotify.com/authorize",
  );
  expect(Object.fromEntries(url.searchParams)).toEqual({
    client_id: config.clientId,
    response_type: "code",
    redirect_uri: LOCAL_REDIRECT,
    scope:
      "playlist-modify-private playlist-read-private playlist-modify-public",
    state: secrets.state,
    code_challenge_method: "S256",
    code_challenge: "challenge",
  });
});

test("one-use return, restoration, URL scrubbing and replay refusal", () => {
  storeReturn(sessionStorage, tx);
  const replace = vi.fn();
  expect(consumeReturn(config, callback, sessionStorage, replace, now)).toEqual(
    { draft, code: "abc", verifier: secrets.verifier },
  );
  expect(replace).toHaveBeenCalledWith("/playlist-forge/");
  expect(sessionStorage.getItem(RETURN_KEY)).toBeNull();
  expect(consumeReturn(config, callback, sessionStorage, replace, now)).toEqual(
    { error: "invalidReturn" },
  );
});

test("denied/cancelled return restores draft; invalid, expired or tampered storage cannot exchange", () => {
  const cases = [
    {
      url: LOCAL_REDIRECT + "?error=access_denied&state=" + secrets.state,
      expected: { draft, error: "denied" },
      at: now,
    },
    { url: LOCAL_REDIRECT, expected: { draft, error: "cancelled" }, at: now },
    {
      url: callback + "&state=extra",
      expected: { error: "invalidReturn" },
      at: now,
    },
    {
      url: callback,
      expected: { error: "invalidReturn" },
      at: now + RETURN_TTL,
    },
    {
      url: LOCAL_REDIRECT + "?code=abc&state=wrong",
      expected: { error: "invalidReturn" },
      at: now,
    },
  ];
  for (const c of cases) {
    storeReturn(sessionStorage, tx);
    expect(consumeReturn(config, c.url, sessionStorage, vi.fn(), c.at)).toEqual(
      c.expected,
    );
    expect(sessionStorage.getItem(RETURN_KEY)).toBeNull();
  }
  sessionStorage.setItem(RETURN_KEY, "{");
  expect(consumeReturn(config, callback, sessionStorage, vi.fn(), now)).toEqual(
    { error: "invalidReturn" },
  );
  expect(consumeReturn(null, callback, sessionStorage, vi.fn(), now)).toEqual({
    error: "invalidReturn",
  });
  expect(
    validatedDraft({ ...draft, tracks: [draft.tracks[0], draft.tracks[0]] }),
  ).toBeNull();
  expect(
    validatedDraft({ ...draft, tracks: [{ ...draft.tracks[0], title: " " }] }),
  ).toBeNull();
  expect(
    validatedDraft({ ...draft, tracks: [{ ...draft.tracks[0], artist: 123 }] }),
  ).toBeNull();
});

function fixture() {
  let time = now;
  const request = vi.fn<typeof fetch>();
  const navigate = vi.fn();
  const auth = new SpotifyAuth(config, {
    storage: sessionStorage,
    navigate,
    request,
    now: () => time,
  });
  return {
    auth,
    request,
    navigate,
    advance: (ms: number) => {
      time += ms;
    },
  };
}
const token = {
  access_token: "access-example",
  refresh_token: "refresh-example",
  token_type: "Bearer",
  expires_in: 3600,
  scope: "playlist-modify-private playlist-read-private",
};
const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 });
const profile = { id: "profile-id", display_name: "José" };

test("connect saves only a return transaction and navigates; duplicate actions are ignored", async () => {
  const { auth, request, navigate } = fixture();
  await Promise.all([auth.begin(draft), auth.begin(draft)]);
  expect(navigate).toHaveBeenCalledTimes(1);
  expect(request).not.toHaveBeenCalled();
  expect(auth.getSnapshot().status).toBe("redirecting");
  const stored = JSON.parse(sessionStorage.getItem(RETURN_KEY)!);
  expect(stored.draft).toEqual(draft);
  expect(new URL(navigate.mock.calls[0][0]).searchParams.get("state")).toBe(
    stored.state,
  );
  auth.disconnect();
  expect(sessionStorage.getItem(RETURN_KEY)).toBeNull();
});

test("exchange and /me verify access, refresh rotates in memory, no tokens in storage or view", async () => {
  const { auth, request, advance } = fixture();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({
    draft,
    code: "example-code",
    verifier: secrets.verifier,
  });
  expect(auth.getSnapshot()).toEqual({ status: "connected", name: "José" });
  expect(request.mock.calls[0][0]).toBe(
    "https://accounts.spotify.com/api/token",
  );
  expect(
    Object.fromEntries(request.mock.calls[0][1]!.body as URLSearchParams),
  ).toEqual({
    grant_type: "authorization_code",
    client_id: config.clientId,
    code: "example-code",
    redirect_uri: LOCAL_REDIRECT,
    code_verifier: secrets.verifier,
  });
  expect(request.mock.calls[1][0]).toBe("https://api.spotify.com/v1/me");
  expect(request.mock.calls[1][1]?.headers).toEqual({
    Authorization: "Bearer access-example",
  });
  advance(3590000);
  request
    .mockResolvedValueOnce(
      ok({
        ...token,
        access_token: "new-access",
        refresh_token: "new-refresh",
        scope: undefined,
      }),
    )
    .mockResolvedValueOnce(ok(profile));
  await Promise.all([auth.checkAccess(), auth.checkAccess()]);
  expect(
    Object.fromEntries(request.mock.calls[2][1]!.body as URLSearchParams),
  ).toEqual({
    grant_type: "refresh_token",
    client_id: config.clientId,
    refresh_token: "refresh-example",
  });
  expect(request.mock.calls[3][1]?.headers).toEqual({
    Authorization: "Bearer new-access",
  });
  expect(request).toHaveBeenCalledTimes(4);
  expect(sessionStorage.length).toBe(0);
  expect(localStorage.length).toBe(0);
  expect(JSON.stringify(auth.getSnapshot())).not.toContain("access-example");
  auth.disconnect();
  await auth.checkAccess();
  expect(request).toHaveBeenCalledTimes(4);
});

test("401 refresh and single retry; 403 means authorization is not proof of API access", async () => {
  const { auth, request } = fixture();
  request
    .mockResolvedValueOnce(ok(token))
    .mockResolvedValueOnce(new Response("", { status: 401 }))
    .mockResolvedValueOnce(ok({ ...token, refresh_token: undefined }))
    .mockResolvedValueOnce(new Response("", { status: 403 }));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  expect(auth.getSnapshot()).toEqual({ status: "error", error: "forbidden" });
  expect(request).toHaveBeenCalledTimes(4);
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  expect(request).toHaveBeenCalledTimes(4);
});

test("missing scopes and rate limit stop further requests; denied callback never exchanges", async () => {
  const a = fixture();
  a.request.mockResolvedValueOnce(
    ok({ ...token, scope: "playlist-read-private" }),
  );
  await a.auth.resume({ code: "abc", verifier: secrets.verifier });
  expect(a.auth.getSnapshot().error).toBe("scopes");
  expect(a.request).toHaveBeenCalledTimes(1);
  const b = fixture();
  b.request
    .mockResolvedValueOnce(ok(token))
    .mockResolvedValueOnce(
      new Response("", { status: 429, headers: { "Retry-After": "120" } }),
    );
  await b.auth.resume({ code: "abc", verifier: secrets.verifier });
  expect(b.auth.getSnapshot().error).toBe("limited");
  await b.auth.begin(draft);
  expect(b.navigate).not.toHaveBeenCalled();
  const c = fixture();
  await c.auth.resume({ error: "denied" });
  expect(c.request).not.toHaveBeenCalled();
  expect(c.auth.getSnapshot().error).toBe("denied");
});

test("storage blocked or disconnect during exchange cannot leave session active", async () => {
  const { auth, navigate } = fixture();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  await auth.begin(draft);
  expect(auth.getSnapshot().error).toBe("storage");
  expect(navigate).not.toHaveBeenCalled();
  const b = fixture();
  let resolve!: (value: Response) => void;
  b.request.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = b.auth.resume({ code: "abc", verifier: secrets.verifier });
  b.auth.disconnect();
  // Fetch honors abort; emulate a late response as well.
  b.request.mockResolvedValueOnce(ok(profile));
  resolve(ok(token));
  await pending;
  expect(b.auth.getSnapshot().status).toBe("idle");
});

test("quota error stops all requests for this session rather than retrying", async () => {
  const { auth, request, advance, navigate } = fixture();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(
    new Response(JSON.stringify({ error: { reason: "QUOTA_EXCEEDED" } }), {
      status: 429,
      headers: { "Retry-After": "120" },
    }),
  );
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  expect(auth.getSnapshot().error).toBe("quota");
  advance(130000);
  auth.disconnect();
  await auth.begin(draft);
  expect(auth.getSnapshot().error).toBe("quota");
  expect(navigate).not.toHaveBeenCalled();
});

test("return validation rejects each malformed field and never preserves unapproved keys", () => {
  for (const value of [
    null,
    [],
    { ...draft, id: "" },
    { ...draft, name: 3 },
    { ...draft, visibility: "public" },
    { ...draft, currentStep: "review" },
    { ...draft, revision: 0 },
    { ...draft, tracks: null },
    { ...draft, tracks: [] },
    { ...draft, tracks: Array(1001).fill(draft.tracks[0]) },
    { ...draft, description: 1 },
  ])
    expect(validatedDraft(value)).toBeNull();
  for (const track of [
    null,
    { ...draft.tracks[0], id: "" },
    { ...draft.tracks[0], title: 3 },
    { ...draft.tracks[0], source: "spotify" },
    { ...draft.tracks[0], sourceRow: 0 },
  ])
    expect(validatedDraft({ ...draft, tracks: [track] })).toBeNull();
  expect(
    validatedDraft({
      ...draft,
      description: "note",
      extra: "ignored",
      tracks: [
        { ...draft.tracks[0], sourceRow: 1, album: "Album", extra: "ignored" },
      ],
    }),
  ).toEqual({
    ...draft,
    description: "note",
    tracks: [{ ...draft.tracks[0], sourceRow: 1, album: "Album" }],
  });
  for (const bad of [
    null,
    { ...tx, config: null },
    { ...tx, config: { ...config, clientId: "b" } },
    { ...tx, config: { ...config, redirectUri: "other" } },
    { ...tx, state: 5 },
    { ...tx, state: "short" },
    { ...tx, verifier: 5 },
    { ...tx, verifier: "short" },
    { ...tx, createdAt: "now" },
    { ...tx, createdAt: 1.5 },
    { ...tx, createdAt: now + 1 },
    { ...tx, draft: null },
  ]) {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify(bad));
    expect(
      consumeReturn(config, callback, sessionStorage, vi.fn(), now),
    ).toEqual({ error: "invalidReturn" });
  }
  for (const suffix of [
    "&error=access_denied",
    "&code=duplicate",
    "&error=access_denied&error=other",
  ]) {
    storeReturn(sessionStorage, tx);
    expect(
      consumeReturn(config, callback + suffix, sessionStorage, vi.fn(), now),
    ).toEqual({ draft, error: "invalidReturn" });
  }
  for (const code of ["", "a%20b", "x".repeat(4097)]) {
    storeReturn(sessionStorage, tx);
    expect(
      consumeReturn(
        config,
        LOCAL_REDIRECT + "?code=" + code + "&state=" + secrets.state,
        sessionStorage,
        vi.fn(),
        now,
      ),
    ).toEqual({ draft, error: "invalidReturn" });
  }
  storeReturn(sessionStorage, tx);
  expect(
    consumeReturn(
      config,
      LOCAL_REDIRECT + "?error=other&state=" + secrets.state,
      sessionStorage,
      vi.fn(),
      now,
    ),
  ).toEqual({ draft, error: "invalidReturn" });
  storeReturn(sessionStorage, tx);
  expect(
    consumeReturn(
      config,
      callback,
      sessionStorage,
      () => {
        throw new Error("blocked");
      },
      now,
    ),
  ).toEqual({ error: "invalidReturn" });
  expect(
    consumeReturn(config, LOCAL_REDIRECT, sessionStorage, vi.fn(), now),
  ).toEqual({});
  expect(() =>
    storeReturn(sessionStorage, { ...tx, draft: { ...draft, tracks: [] } }),
  ).toThrow();
  expect(() =>
    storeReturn(sessionStorage, {
      ...tx,
      draft: {
        ...draft,
        tracks: [{ ...draft.tracks[0], title: "x".repeat(2500001) }],
      },
    }),
  ).toThrow();
});

test("inaccessible storage fails closed and never exchanges", () => {
  const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(consumeReturn(config, callback, sessionStorage, vi.fn(), now)).toEqual(
    { error: "storage" },
  );
  expect(
    consumeReturn(null, LOCAL_REDIRECT, sessionStorage, vi.fn(), now),
  ).toEqual({});
  read.mockRestore();
  storeReturn(sessionStorage, tx);
  const remove = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(() => {
      throw new Error("blocked");
    });
  expect(consumeReturn(config, callback, sessionStorage, vi.fn(), now)).toEqual(
    { error: "storage" },
  );
  remove.mockRestore();
});

test("token validation rejects malformed responses and never calls profile", async () => {
  for (const value of [
    null,
    { ...token, access_token: "" },
    { ...token, token_type: 1 },
    { ...token, token_type: "other" },
    { ...token, expires_in: "3600" },
    { ...token, expires_in: 1.5 },
    { ...token, expires_in: 0 },
    { ...token, expires_in: 86401 },
    { ...token, refresh_token: undefined },
    { ...token, refresh_token: "\n" },
    { ...token, scope: 3 },
  ]) {
    const { auth, request } = fixture();
    request.mockResolvedValueOnce(ok(value));
    await auth.resume({ code: "abc", verifier: secrets.verifier });
    expect(["token", "scopes"]).toContain(auth.getSnapshot().error);
    expect(request).toHaveBeenCalledTimes(1);
  }
  for (const value of [null, { id: "" }, { id: 123 }]) {
    const { auth, request } = fixture();
    request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(value));
    await auth.resume({ code: "abc", verifier: secrets.verifier });
    expect(auth.getSnapshot().error).toBe("profile");
  }
  const { auth, request } = fixture();
  request
    .mockResolvedValueOnce(ok(token))
    .mockResolvedValueOnce(new Response("", { status: 401 }))
    .mockResolvedValueOnce(ok(token))
    .mockResolvedValueOnce(new Response("", { status: 401 }));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  expect(auth.getSnapshot().error).toBe("unauthorized");
  expect(request).toHaveBeenCalledTimes(4);
});

test("read-only search encodes query, validates response, refreshes once and keeps tokens private", async () => {
  const { auth, request } = fixture();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  request
    .mockResolvedValueOnce(new Response("", { status: 401 }))
    .mockResolvedValueOnce(ok({ ...token, access_token: "rotated" }))
    .mockResolvedValueOnce(ok({ tracks: { items: [] } }));
  expect(
    await auth.searchTracks(draft.tracks[0], new AbortController().signal),
  ).toEqual([]);
  const url = new URL(String(request.mock.calls[2][0]));
  expect(url.pathname).toBe("/v1/search");
  expect(url.searchParams.get("q")).toBe("Tema Grupo");
  expect(url.searchParams.get("limit")).toBe("10");
  expect(request.mock.calls[4][1]?.headers).toEqual({
    Authorization: "Bearer rotated",
  });
  expect(request.mock.calls[4][1]?.method).toBe("GET");
  expect(sessionStorage.length).toBe(0);
  expect(JSON.stringify(auth.getSnapshot())).not.toContain("rotated");
});

test("search rate limit and quota stop calls without misreporting empty results", async () => {
  const { auth, request, advance } = fixture();
  const signal = new AbortController().signal;
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  request.mockResolvedValueOnce(
    new Response("", { status: 429, headers: { "Retry-After": "120" } }),
  );
  await expect(
    auth.searchTracks(draft.tracks[0], signal),
  ).rejects.toMatchObject({ reason: "limited" });
  await expect(
    auth.searchTracks(draft.tracks[0], signal),
  ).rejects.toMatchObject({ reason: "limited" });
  expect(request).toHaveBeenCalledTimes(3);
  advance(120000);
  request.mockResolvedValueOnce(
    new Response(JSON.stringify({ error: { reason: "QUOTA_EXCEEDED" } }), {
      status: 429,
    }),
  );
  await expect(
    auth.searchTracks(draft.tracks[0], signal),
  ).rejects.toMatchObject({ reason: "quota" });
  advance(10000000);
  await expect(
    auth.searchTracks(draft.tracks[0], signal),
  ).rejects.toMatchObject({ reason: "quota" });
  expect(request).toHaveBeenCalledTimes(4);
  expect(auth.getSnapshot().status).toBe("connected");
});

test("cancel and disconnect discard late search responses, and block concurrent search", async () => {
  const { auth, request } = fixture();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  let resolve!: (response: Response) => void;
  request.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = auth.searchTracks(
    draft.tracks[0],
    new AbortController().signal,
  );
  await expect(
    auth.searchTracks(draft.tracks[1], new AbortController().signal),
  ).rejects.toMatchObject({ reason: "network" });
  auth.disconnect();
  resolve(ok({ tracks: { items: [] } }));
  await expect(pending).rejects.toMatchObject({ reason: "network" });
  expect(auth.getSnapshot().status).toBe("idle");
  await expect(
    auth.searchTracks(draft.tracks[0], new AbortController().signal),
  ).rejects.toMatchObject({ reason: "unauthorized" });
});

test("search handles malformed result and revoked access", async () => {
  const { auth, request } = fixture();
  const signal = new AbortController().signal;
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  request.mockResolvedValueOnce(ok({ unexpected: true }));
  await expect(
    auth.searchTracks(draft.tracks[0], signal),
  ).rejects.toMatchObject({ reason: "search" });
  expect(auth.getSnapshot().status).toBe("connected");
  request.mockResolvedValueOnce(new Response("", { status: 403 }));
  await expect(
    auth.searchTracks(draft.tracks[0], signal),
  ).rejects.toMatchObject({ reason: "forbidden" });
  expect(auth.getSnapshot()).toEqual({ status: "error", error: "forbidden" });
});

const playlistId = "P".repeat(22);
const playlistUri = "spotify:track:" + "a".repeat(22);
const playlistPlan = {
  name: "Private test",
  description: "",
  uris: [playlistUri],
  omitted: 1,
};
const playlistMeta = {
  id: playlistId,
  owner: { id: profile.id },
  public: false,
  collaborative: false,
  snapshot_id: "test-snapshot",
};
const created = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 201 });
const playlistPage = (uris: string[]) =>
  ok({
    offset: 0,
    total: uris.length,
    items: uris.map((uri) => ({ item: { uri } })),
  });

test("playlist writes are guarded, fixed, private, sequential and verified, with no token leak", async () => {
  const { auth, request, advance } = fixture();
  await auth.createPrivatePlaylist(playlistPlan);
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  await auth.createPrivatePlaylist({ ...playlistPlan, uris: [] });
  expect(request).toHaveBeenCalledTimes(2);
  advance(3590000);
  request
    .mockResolvedValueOnce(ok({ ...token, access_token: "new-access" }))
    .mockResolvedValueOnce(created({ id: playlistId }))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(playlistPage([]))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(created({ snapshot_id: "new" }))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(playlistPage([playlistUri]))
    .mockResolvedValueOnce(ok(playlistMeta));
  await Promise.all([
    auth.createPrivatePlaylist(playlistPlan),
    auth.createPrivatePlaylist(playlistPlan),
  ]);
  expect(auth.getSnapshot().playlist).toMatchObject({
    status: "success",
    verified: 1,
    omitted: 1,
  });
  const writes = request.mock.calls.filter(
    ([url, init]) =>
      String(url).startsWith("https://api.spotify.com") &&
      init?.method === "POST",
  );
  expect(
    writes.map(([url, init]) => [url, JSON.parse(String(init?.body))]),
  ).toEqual([
    [
      "https://api.spotify.com/v1/me/playlists",
      {
        name: "Private test",
        description: "",
        public: false,
        collaborative: false,
      },
    ],
    [
      "https://api.spotify.com/v1/playlists/" + playlistId + "/items",
      { uris: [playlistUri] },
    ],
  ]);
  expect(writes[0][1]?.headers).toMatchObject({
    Authorization: "Bearer new-access",
  });
  expect(JSON.stringify(auth.getSnapshot())).not.toContain("new-access");
  expect(sessionStorage.length).toBe(0);
  await auth.createPrivatePlaylist(playlistPlan);
  expect(request).toHaveBeenCalledTimes(11);
  auth.clearCompletedPlaylist();
  expect(auth.getSnapshot().playlist).toBeUndefined();
});

test.each([401, 403, 429, 500])(
  "creation HTTP %i does not replay a POST or silently create another playlist",
  async (status) => {
    const { auth, request } = fixture();
    request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
    await auth.resume({ code: "abc", verifier: secrets.verifier });
    request.mockResolvedValueOnce(new Response("", { status }));
    await auth.createPrivatePlaylist(playlistPlan);
    expect(request).toHaveBeenCalledTimes(3);
    expect(auth.getSnapshot().playlist?.status).toBe(
      status === 500 ? "uncertain" : "failed",
    );
    await auth.createPrivatePlaylist(playlistPlan);
    await auth.checkCreatedPlaylist();
    await auth.resumeCreatedPlaylist();
    expect(request).toHaveBeenCalledTimes(3);
    if (status === 500) {
      auth.clearCompletedPlaylist();
      expect(auth.getSnapshot().playlist?.status).toBe("uncertain");
    }
  },
);

test("append rate limit stops writes, explicit verified resume only after cooldown", async () => {
  const { auth, request, advance } = fixture();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  request
    .mockResolvedValueOnce(created({ id: playlistId }))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(playlistPage([]))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(
      new Response("", { status: 429, headers: { "Retry-After": "120" } }),
    );
  await auth.createPrivatePlaylist(playlistPlan);
  expect(auth.getSnapshot().playlist).toMatchObject({
    status: "uncertain",
    id: playlistId,
    reason: "limited",
  });
  await auth.checkCreatedPlaylist();
  expect(request).toHaveBeenCalledTimes(7);
  advance(120000);
  request
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(playlistPage([]))
    .mockResolvedValueOnce(ok(playlistMeta));
  await auth.checkCreatedPlaylist();
  expect(auth.getSnapshot().playlist).toMatchObject({
    status: "partial",
    canResume: true,
    verified: 0,
  });
  request
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(playlistPage([]))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(created({ snapshot_id: "new" }))
    .mockResolvedValueOnce(ok(playlistMeta))
    .mockResolvedValueOnce(playlistPage([playlistUri]))
    .mockResolvedValueOnce(ok(playlistMeta));
  await auth.resumeCreatedPlaylist();
  expect(auth.getSnapshot().playlist).toMatchObject({
    status: "success",
    verified: 1,
  });
  expect(
    request.mock.calls.filter(([url]) => String(url).endsWith("/me/playlists")),
  ).toHaveLength(1);
});

test("uncertain creation after network failure and disconnect during late response", async () => {
  const { auth, request } = fixture();
  request.mockResolvedValueOnce(ok(token)).mockResolvedValueOnce(ok(profile));
  await auth.resume({ code: "abc", verifier: secrets.verifier });
  request.mockRejectedValueOnce(new Error("network"));
  await auth.createPrivatePlaylist(playlistPlan);
  expect(auth.getSnapshot().playlist).toMatchObject({
    status: "uncertain",
    reason: "network",
  });
  expect(auth.getSnapshot().playlist?.id).toBeUndefined();
  auth.disconnect();
  expect(auth.getSnapshot()).toEqual({ status: "idle" });
  const other = fixture();
  other.request
    .mockResolvedValueOnce(ok(token))
    .mockResolvedValueOnce(ok(profile));
  await other.auth.resume({ code: "abc", verifier: secrets.verifier });
  let resolve!: (value: Response) => void;
  other.request.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = other.auth.createPrivatePlaylist(playlistPlan);
  expect(other.auth.getSnapshot().playlistBusy).toBe(true);
  other.auth.disconnect();
  resolve(created({ id: playlistId }));
  await pending;
  expect(other.auth.getSnapshot()).toEqual({ status: "idle" });
  expect(other.request).toHaveBeenCalledTimes(3);
});

test.each([200, 403])(
  "automatic privacy update HTTP %i is checked before any insertion",
  async (status) => {
    const { auth, request } = fixture();
    const publicMeta = { ...playlistMeta, public: true };
    request
      .mockResolvedValueOnce(
        ok({ ...token, scope: token.scope + " playlist-modify-public" }),
      )
      .mockResolvedValueOnce(ok(profile));
    await auth.resume({ code: "abc", verifier: secrets.verifier });
    request
      .mockResolvedValueOnce(created({ id: playlistId }))
      .mockResolvedValueOnce(ok(publicMeta))
      .mockResolvedValueOnce(ok(publicMeta))
      .mockResolvedValueOnce(playlistPage([]))
      .mockResolvedValueOnce(ok(publicMeta))
      .mockResolvedValueOnce(new Response(null, { status }));
    if (status === 200) {
      request
        .mockResolvedValueOnce(ok(playlistMeta))
        .mockResolvedValueOnce(playlistPage([]))
        .mockResolvedValueOnce(ok(playlistMeta))
        .mockResolvedValueOnce(created({ snapshot_id: "new" }))
        .mockResolvedValueOnce(ok(playlistMeta))
        .mockResolvedValueOnce(playlistPage([playlistUri]))
        .mockResolvedValueOnce(ok(playlistMeta));
    }
    await auth.createPrivatePlaylist(playlistPlan);
    const puts = request.mock.calls.filter(
      ([, init]) => init?.method === "PUT",
    );
    expect(puts).toHaveLength(1);
    expect(puts[0][0]).toBe(
      "https://api.spotify.com/v1/playlists/" + playlistId,
    );
    expect(JSON.parse(String(puts[0][1]?.body))).toEqual({ public: false });
    expect(auth.getSnapshot().status).toBe("connected");
    if (status === 403) {
      expect(auth.getSnapshot().playlist).toMatchObject({
        status: "conflict",
        privacyRepairFailed: true,
        insertionStarted: false,
      });
      expect(
        request.mock.calls.filter(
          ([url, init]) =>
            String(url).endsWith("/items") && init?.method === "POST",
        ),
      ).toHaveLength(0);
      request
        .mockResolvedValueOnce(ok(playlistMeta))
        .mockResolvedValueOnce(playlistPage([]))
        .mockResolvedValueOnce(ok(playlistMeta));
      await auth.checkCreatedPlaylist();
      expect(auth.getSnapshot().playlist?.canResume).toBe(true);
      expect(
        request.mock.calls.filter(([, init]) => init?.method === "PUT"),
      ).toHaveLength(1);
    } else {
      expect(auth.getSnapshot().playlist).toMatchObject({
        status: "success",
        verified: 1,
      });
    }
  },
);
