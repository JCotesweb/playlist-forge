import { expect, test, vi } from "vitest";
import {
  PlaylistFailure,
  PlaylistOperation,
  exactPrefix,
  validPlan,
  selection,
  type PlaylistPlan,
  type PlaylistGateway,
} from "./playlistService";
import { playlistGateway } from "./playlistApi";
import type { Track } from "../../domain/track";
import type { TrackMatch } from "../matching/matchService";

const id = "P".repeat(22),
  owner = "owner";
const uri = (letter: string) => "spotify:track:" + letter.repeat(22);
const first = uri("a"),
  second = uri("b");
const plan: PlaylistPlan = {
  name: "Test",
  description: "",
  uris: [first, second, first],
  omitted: 1,
};
const meta = {
  id,
  owner: { id: owner },
  public: false,
  collaborative: false,
  snapshot_id: "snapshot",
};
function fixture() {
  const actual: string[] = [];
  const gateway: PlaylistGateway = {
    create: vi.fn(async () => id),
    append: vi.fn(async (_id, batch) => {
      actual.push(...batch);
    }),
    inspect: vi.fn(async () => ({ compatible: true, uris: [...actual] })),
  };
  return { actual, gateway, operation: new PlaylistOperation(plan, vi.fn()) };
}

test("selection preserves order and repeated occurrences; never includes unconfirmed tracks", () => {
  const tracks: Track[] = ["1", "2", "3", "4"].map((id) => ({
    id,
    title: "Track " + id,
    source: "manual",
  }));
  const selected = {
    spotifyId: "a".repeat(22),
    uri: first,
    title: "Track",
    artists: ["Artist"],
    album: "Album",
    spotifyUrl: "https://open.spotify.com/track/" + "a".repeat(22),
  };
  const match = (
    trackId: string,
    status: TrackMatch["status"],
    isPlayable?: boolean,
  ): TrackMatch => ({
    trackId,
    status,
    candidates: [],
    confidence: 100,
    selectedTrack: { ...selected, isPlayable },
  });
  const matches = new Map([
    ["1", match("1", "confirmed")],
    ["2", match("2", "uncertain")],
    ["3", match("3", "confirmed")],
    ["4", match("4", "confirmed", false)],
  ]);
  expect(selection(tracks, matches)).toEqual({
    uris: [first, first],
    omitted: [tracks[1], tracks[3]],
  });
  expect(selection(tracks, new Map()).omitted).toEqual(tracks);
  expect(validPlan(plan)).toBe(true);
  for (const bad of [
    { ...plan, name: " " },
    { ...plan, name: "x".repeat(101) },
    { ...plan, description: "x".repeat(301) },
    { ...plan, uris: [] },
    { ...plan, uris: ["https://evil.example/"] },
    { ...plan, omitted: -1 },
    { ...plan, omitted: 1.5 },
    { ...plan, uris: Array(1000).fill(first) },
    { ...plan, name: " Test" },
  ])
    expect(validPlan(bad)).toBe(false);
  expect(() => new PlaylistOperation({ ...plan, uris: [] }, vi.fn())).toThrow();
  expect(exactPrefix([first, first], plan.uris)).toBe(false);
  expect(exactPrefix([...plan.uris, second], plan.uris)).toBe(false);
  expect(exactPrefix([first, second], plan.uris)).toBe(true);
});

test("one creation, exact order, correct batch sizes including duplicate URIs", async () => {
  const { gateway, actual } = fixture();
  const large = {
    ...plan,
    uris: Array.from({ length: 201 }, (_, i) => (i % 2 === 0 ? first : second)),
  };
  const operation = new PlaylistOperation(large, vi.fn());
  await Promise.all([operation.start(gateway), operation.start(gateway)]);
  expect(gateway.create).toHaveBeenCalledTimes(1);
  expect(
    vi.mocked(gateway.append).mock.calls.map((call) => call[1].length),
  ).toEqual([100, 100, 1]);
  expect(actual).toEqual(large.uris);
  expect(operation.result).toMatchObject({
    status: "success",
    id,
    verified: 201,
    acknowledged: 201,
    canResume: false,
    omitted: 1,
  });
  await operation.start(gateway);
  await operation.check(gateway);
  await operation.resume(gateway);
  expect(gateway.create).toHaveBeenCalledTimes(1);
});

test("unknown creation outcome never repeats even if response ID is malformed", async () => {
  for (const event of [
    new Error("lost"),
    new PlaylistFailure("limited", true),
    "bad",
  ]) {
    const { gateway, operation } = fixture();
    if (typeof event === "string")
      vi.mocked(gateway.create).mockResolvedValue(event);
    else vi.mocked(gateway.create).mockRejectedValue(event);
    await operation.start(gateway);
    expect(operation.result.status).toBe(
      event instanceof PlaylistFailure ? "failed" : "uncertain",
    );
    await operation.start(gateway);
    await operation.check(gateway);
    await operation.resume(gateway);
    expect(gateway.create).toHaveBeenCalledTimes(1);
    expect(gateway.append).not.toHaveBeenCalled();
  }
});

test("definitely rejected second batch is resumed only after exact read and explicit request", async () => {
  const { gateway, actual } = fixture();
  const large = {
    ...plan,
    uris: Array.from({ length: 101 }, (_, i) => (i % 2 === 0 ? first : second)),
  };
  const operation = new PlaylistOperation(large, vi.fn());
  vi.mocked(gateway.append)
    .mockImplementationOnce(async (_id, batch) => {
      actual.push(...batch);
    })
    .mockRejectedValueOnce(new PlaylistFailure("limited", true));
  vi.mocked(gateway.inspect)
    .mockImplementationOnce(async () => ({ compatible: true, uris: [] }))
    .mockRejectedValueOnce(new PlaylistFailure("limited", true));
  await operation.start(gateway);
  expect(operation.result).toMatchObject({
    status: "uncertain",
    acknowledged: 100,
    canResume: false,
  });
  await operation.resume(gateway);
  expect(gateway.append).toHaveBeenCalledTimes(2);
  await operation.check(gateway);
  expect(operation.result).toMatchObject({
    status: "partial",
    verified: 100,
    canResume: true,
  });
  await operation.resume(gateway);
  expect(gateway.create).toHaveBeenCalledTimes(1);
  expect(actual).toEqual(large.uris);
  expect(operation.result).toMatchObject({ status: "success", verified: 101 });
});

test("network failure after POST can verify success but never offers uncertain replay", async () => {
  const { gateway, operation, actual } = fixture();
  vi.mocked(gateway.append).mockImplementationOnce(async (_id, batch) => {
    actual.push(batch[0]);
    throw new PlaylistFailure("network");
  });
  await operation.start(gateway);
  expect(operation.result).toMatchObject({
    status: "partial",
    verified: 1,
    canResume: false,
  });
  await operation.resume(gateway);
  expect(gateway.append).toHaveBeenCalledTimes(1);
  actual.push(second, first);
  await operation.check(gateway);
  expect(operation.result.status).toBe("success");
});

test("unexpected initial content, wrong order, privacy change or acknowledged prefix regression block writes", async () => {
  for (const mismatch of [
    { compatible: false, uris: [] },
    { compatible: true, uris: [first] },
    { compatible: true, uris: [second] },
  ]) {
    const { gateway, operation } = fixture();
    vi.mocked(gateway.inspect).mockResolvedValueOnce(mismatch);
    await operation.start(gateway);
    expect(operation.result.status).toBe("conflict");
    expect(gateway.append).not.toHaveBeenCalled();
  }
  const { gateway, actual } = fixture();
  const large = { ...plan, uris: Array(101).fill(first) };
  const operation = new PlaylistOperation(large, vi.fn());
  vi.mocked(gateway.append)
    .mockImplementationOnce(async (_id, batch) => {
      actual.push(...batch);
    })
    .mockRejectedValueOnce(new PlaylistFailure("limited", true));
  vi.mocked(gateway.inspect)
    .mockResolvedValueOnce({ compatible: true, uris: [] })
    .mockResolvedValueOnce({ compatible: true, uris: Array(99).fill(first) });
  await operation.start(gateway);
  expect(operation.result).toMatchObject({
    verified: 99,
    acknowledged: 100,
    canResume: false,
  });
  await operation.check(gateway);
  expect(operation.result.canResume).toBe(true);
  actual.pop();
  await operation.resume(gateway);
  expect(gateway.append).toHaveBeenCalledTimes(2);
  expect(operation.result.canResume).toBe(false);
});

test("fixed endpoints and JSON private creation; paginated read verifies snapshots and preserves repetitions", async () => {
  const request = vi.fn(
    async (
      url: string,
      method: "GET" | "POST" | "PUT",
      body?: unknown,
    ): Promise<unknown> => {
      if (url.endsWith("/me/playlists")) {
        expect(method).toBe("POST");
        expect(body).toEqual({
          name: "Test",
          description: "",
          public: false,
          collaborative: false,
        });
        return { id };
      }
      if (method === "POST") {
        expect(url).toBe(
          "https://api.spotify.com/v1/playlists/" + id + "/items",
        );
        expect(body).toEqual({ uris: [first, second, first] });
        return { snapshot_id: "after" };
      }
      const parsed = new URL(url);
      expect(parsed.origin).toBe("https://api.spotify.com");
      if (!parsed.pathname.endsWith("/items")) return meta;
      const offset = Number(parsed.searchParams.get("offset"));
      expect(parsed.searchParams.get("limit")).toBe("100");
      return {
        offset,
        total: 101,
        items: Array.from({ length: offset === 0 ? 100 : 1 }, (_, i) => ({
          item: { uri: (offset + i) % 2 === 0 ? first : second },
        })),
        next: "https://evil.example",
      };
    },
  );
  const gateway = playlistGateway(request, owner);
  expect(await gateway.create(plan)).toBe(id);
  await gateway.append(id, plan.uris);
  const inspected = await gateway.inspect(id, 101);
  expect(inspected).toEqual({
    compatible: true,
    uris: Array.from({ length: 101 }, (_, i) => (i % 2 === 0 ? first : second)),
  });
  expect(request).toHaveBeenCalledTimes(6);
  await expect(gateway.append("bad", [first])).rejects.toMatchObject({
    rejected: true,
  });
  await expect(gateway.append(id, [])).rejects.toMatchObject({
    rejected: true,
  });
  await expect(
    gateway.append(id, Array(101).fill(first)),
  ).rejects.toMatchObject({ rejected: true });
});

test("malformed API responses, legacy track field, conflicts and snapshot changes fail closed", async () => {
  const request = vi.fn<Parameters<typeof playlistGateway>[0]>();
  const gateway = playlistGateway(request, owner);
  request.mockResolvedValueOnce({ id: "bad" });
  await expect(gateway.create(plan)).rejects.toMatchObject({
    reason: "response",
  });
  request.mockResolvedValueOnce({});
  await expect(gateway.append(id, [first])).rejects.toMatchObject({
    reason: "response",
  });
  request.mockResolvedValueOnce({ ...meta, public: true });
  expect(await gateway.inspect(id, 1)).toEqual({
    compatible: false,
    uris: [],
    issue: "visibilityMismatch",
  });
  request.mockResolvedValueOnce({ ...meta, owner: null });
  await expect(gateway.inspect(id, 1)).rejects.toMatchObject({
    reason: "response",
  });
  request
    .mockResolvedValueOnce(meta)
    .mockResolvedValueOnce({
      total: 1,
      offset: 0,
      items: [{ track: { uri: first } }],
    })
    .mockResolvedValueOnce({ ...meta, snapshot_id: "changed" });
  expect(await gateway.inspect(id, 1)).toEqual({
    compatible: false,
    uris: [first],
    issue: "snapshotChanged",
  });
  for (const row of [
    null,
    { item: null },
    { item: { uri: first }, track: { uri: second } },
    { item: { uri: "spotify:episode:" + "a".repeat(22) } },
  ]) {
    request
      .mockResolvedValueOnce(meta)
      .mockResolvedValueOnce({ total: 1, offset: 0, items: [row] });
    expect(await gateway.inspect(id, 1)).toEqual({
      compatible: false,
      uris: [],
      issue: "invalidItem",
    });
  }
  request.mockResolvedValueOnce(meta).mockResolvedValueOnce({
    total: 2,
    offset: 0,
    items: [{ item: { uri: first } }, { item: { uri: second } }],
  });
  expect(await gateway.inspect(id, 1)).toEqual({
    compatible: false,
    uris: [],
    issue: "unexpectedCount",
  });
  request
    .mockResolvedValueOnce(meta)
    .mockResolvedValueOnce({ total: 1, offset: 0, items: [] });
  await expect(gateway.inspect(id, 1)).rejects.toMatchObject({
    reason: "response",
  });
});

test.each([
  [{ ...meta, owner: { id: "another" } }, "ownerMismatch"],
  [{ ...meta, public: true }, "visibilityMismatch"],
  [{ ...meta, public: null }, "visibilityMismatch"],
  [{ ...meta, collaborative: true }, "collaborationMismatch"],
])(
  "preflight conflict exposes the reason without dispatching insertion",
  async (metadata, reason) => {
    const request = vi.fn<Parameters<typeof playlistGateway>[0]>();
    request.mockResolvedValueOnce({ id }).mockResolvedValueOnce(metadata);
    const operation = new PlaylistOperation(plan, vi.fn());
    await operation.start(playlistGateway(request, owner));
    expect(operation.result).toMatchObject({
      status: "conflict",
      reason,
      acknowledged: 0,
      insertionStarted: false,
      canResume: false,
    });
    expect(request).toHaveBeenCalledTimes(2);
    expect(
      request.mock.calls.filter((call) => call[1] === "POST"),
    ).toHaveLength(1);
  },
);

test("snapshot change on final verification identifies the insertion phase", async () => {
  const { gateway, operation } = fixture();
  vi.mocked(gateway.inspect)
    .mockResolvedValueOnce({ compatible: true, uris: [] })
    .mockResolvedValueOnce({
      compatible: false,
      uris: [...plan.uris],
      issue: "snapshotChanged",
    });
  await operation.start(gateway);
  expect(operation.result).toMatchObject({
    status: "conflict",
    reason: "snapshotChanged",
    acknowledged: 3,
    insertionStarted: true,
    canResume: false,
  });
  await operation.resume(gateway);
  expect(gateway.append).toHaveBeenCalledTimes(1);
});

test("a corrected visibility conflict permits explicit first insertion without creating another playlist", async () => {
  const { gateway, operation, actual } = fixture();
  const visibilityConflict = {
    compatible: false,
    uris: [],
    issue: "visibilityMismatch" as const,
  };
  vi.mocked(gateway.inspect)
    .mockResolvedValueOnce(visibilityConflict)
    .mockResolvedValueOnce(visibilityConflict);
  await operation.start(gateway);
  expect(operation.result).toMatchObject({
    status: "conflict",
    reason: "visibilityMismatch",
    insertionStarted: false,
    canResume: false,
  });
  await operation.check(gateway);
  await operation.resume(gateway);
  expect(gateway.append).not.toHaveBeenCalled();
  await operation.check(gateway);
  expect(operation.result).toMatchObject({
    status: "partial",
    verified: 0,
    insertionStarted: false,
    canResume: true,
    reason: undefined,
  });
  expect(gateway.append).not.toHaveBeenCalled();
  await operation.resume(gateway);
  expect(gateway.create).toHaveBeenCalledTimes(1);
  expect(gateway.append).toHaveBeenCalledTimes(1);
  expect(gateway.append).toHaveBeenCalledWith(id, plan.uris);
  expect(actual).toEqual(plan.uris);
  expect(operation.result).toMatchObject({ status: "success", verified: 3 });
});

test("a recovered privacy conflict is checked again before writing", async () => {
  const { gateway, operation } = fixture();
  const conflict = {
    compatible: false,
    uris: [],
    issue: "visibilityMismatch" as const,
  };
  vi.mocked(gateway.inspect).mockResolvedValueOnce(conflict);
  await operation.start(gateway);
  await operation.check(gateway);
  expect(operation.result.canResume).toBe(true);
  vi.mocked(gateway.inspect).mockResolvedValueOnce(conflict);
  await operation.resume(gateway);
  expect(operation.result.canResume).toBe(false);
  expect(gateway.append).not.toHaveBeenCalled();
  await operation.check(gateway);
  expect(operation.result.canResume).toBe(true);
  vi.mocked(gateway.inspect).mockResolvedValueOnce({
    compatible: true,
    uris: [first],
  });
  await operation.resume(gateway);
  expect(operation.result).toMatchObject({
    status: "conflict",
    reason: "initialContent",
    canResume: false,
  });
  expect(gateway.append).not.toHaveBeenCalled();
  await operation.check(gateway);
  expect(operation.result.canResume).toBe(false);
});

test.each([
  "ownerMismatch",
  "collaborationMismatch",
  "snapshotChanged",
  "unexpectedCount",
  "invalidItem",
] as const)(
  "a %s conflict cannot be recovered as a privacy conflict",
  async (issue) => {
    const { gateway, operation } = fixture();
    vi.mocked(gateway.inspect).mockResolvedValueOnce({
      compatible: false,
      uris: [],
      issue,
    });
    await operation.start(gateway);
    await operation.check(gateway);
    await operation.resume(gateway);
    expect(operation.result.canResume).toBe(false);
    expect(gateway.append).not.toHaveBeenCalled();
  },
);

test("privacy conflicts after an insertion attempt still block resumption", async () => {
  const { gateway, operation } = fixture();
  vi.mocked(gateway.append).mockRejectedValueOnce(
    new PlaylistFailure("limited", true),
  );
  vi.mocked(gateway.inspect)
    .mockResolvedValueOnce({ compatible: true, uris: [] })
    .mockResolvedValueOnce({
      compatible: false,
      uris: [],
      issue: "visibilityMismatch",
    });
  await operation.start(gateway);
  await operation.check(gateway);
  await operation.resume(gateway);
  expect(operation.result.canResume).toBe(false);
  expect(gateway.append).toHaveBeenCalledTimes(1);
});

test.each([
  { ...meta, public: null },
  { ...meta, public: true, collaborative: true },
  { ...meta, public: true, owner: { id: "other" } },
])(
  "automatic repair cannot write without explicit public visibility and safe ownership",
  async (metadata) => {
    const request = vi.fn<Parameters<typeof playlistGateway>[0]>();
    request
      .mockResolvedValueOnce({ id })
      .mockResolvedValueOnce(metadata)
      .mockResolvedValueOnce(metadata);
    const operation = new PlaylistOperation(plan, vi.fn());
    await operation.start(playlistGateway(request, owner, true));
    expect(
      request.mock.calls.filter(([, method]) => method === "PUT"),
    ).toHaveLength(0);
    expect(operation.result.insertionStarted).toBe(false);
  },
);

test("automatic privacy repair refuses nonempty playlist or changed snapshot", async () => {
  for (const changed of [false, true]) {
    const request = vi.fn<Parameters<typeof playlistGateway>[0]>();
    const publicMeta = { ...meta, public: true };
    request
      .mockResolvedValueOnce({ id })
      .mockResolvedValueOnce(publicMeta)
      .mockResolvedValueOnce(publicMeta)
      .mockResolvedValueOnce(
        changed
          ? { offset: 0, total: 0, items: [] }
          : { offset: 0, total: 1, items: [{ item: { uri: first } }] },
      )
      .mockResolvedValueOnce({ ...publicMeta, snapshot_id: "changed" });
    const operation = new PlaylistOperation(plan, vi.fn());
    await operation.start(playlistGateway(request, owner, true));
    expect(operation.result).toMatchObject({
      status: "conflict",
      reason: changed ? "snapshotChanged" : "initialContent",
      insertionStarted: false,
    });
    expect(
      request.mock.calls.filter(([, method]) => method === "PUT"),
    ).toHaveLength(0);
  }
});
