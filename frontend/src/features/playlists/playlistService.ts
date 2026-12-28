import { MAX_TRACKS, type Track } from "../../domain/track";
import type { TrackMatch } from "../matching/matchService";

export const WRITE_BATCH = 100;
export const MAX_NAME = 100;
export const MAX_DESCRIPTION = 300;
export const validPlaylistId = (id: unknown): id is string =>
  typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
export const validTrackUri = (uri: unknown): uri is string =>
  typeof uri === "string" && /^spotify:track:[A-Za-z0-9]{22}$/.test(uri);

export interface PlaylistPlan {
  name: string;
  description: string;
  uris: readonly string[];
  omitted: number;
}

export function selection(
  tracks: readonly Track[],
  matches: ReadonlyMap<string, TrackMatch>,
) {
  const uris: string[] = [];
  const omitted: Track[] = [];
  for (const track of tracks) {
    const match = matches.get(track.id);
    if (
      match?.status === "confirmed" &&
      match.selectedTrack?.isPlayable !== false &&
      validTrackUri(match.selectedTrack?.uri)
    )
      uris.push(match.selectedTrack.uri);
    else omitted.push(track);
  }
  return { uris, omitted };
}

export function validPlan(plan: PlaylistPlan): boolean {
  return (
    typeof plan.name === "string" &&
    plan.name === plan.name.trim() &&
    plan.name.length > 0 &&
    plan.name.length <= MAX_NAME &&
    typeof plan.description === "string" &&
    plan.description.length <= MAX_DESCRIPTION &&
    Array.isArray(plan.uris) &&
    plan.uris.length > 0 &&
    plan.uris.every(validTrackUri) &&
    Number.isSafeInteger(plan.omitted) &&
    plan.omitted >= 0 &&
    plan.uris.length + plan.omitted <= MAX_TRACKS
  );
}

/** True only for a prefix in precisely the original order, including repetitions. */
export function exactPrefix(
  actual: readonly string[],
  expected: readonly string[],
) {
  return (
    actual.length <= expected.length &&
    actual.every((uri, i) => uri === expected[i])
  );
}

export type PlaylistStatus =
  | "creating"
  | "privatizing"
  | "adding"
  | "verifying"
  | "success"
  | "partial"
  | "uncertain"
  | "conflict"
  | "failed";
export interface PlaylistResult {
  status: PlaylistStatus;
  id?: string;
  expected: number;
  omitted: number;
  acknowledged: number;
  insertionStarted: boolean;
  privacyRepairFailed?: boolean;
  verified?: number;
  canResume: boolean;
  reason?: string;
}

/** Only an explicit rejection or a request prevented before dispatch is definitive. */
export class PlaylistFailure extends Error {
  constructor(
    readonly reason: string,
    readonly rejected = false,
  ) {
    super(reason);
  }
}

export type PlaylistCheckIssue =
  | "ownerMismatch"
  | "visibilityMismatch"
  | "collaborationMismatch"
  | "snapshotChanged"
  | "unexpectedCount"
  | "invalidItem";

export interface PlaylistGateway {
  create(plan: PlaylistPlan): Promise<string>;
  repairPrivacy?(id: string): Promise<boolean>;
  append(id: string, uris: readonly string[]): Promise<void>;
  inspect(
    id: string,
    maximum: number,
  ): Promise<{
    compatible: boolean;
    uris: string[];
    issue?: PlaylistCheckIssue;
  }>;
}

const failure = (error: unknown) =>
  error instanceof PlaylistFailure ? error : new PlaylistFailure("network");

/**
 * One creation attempt in memory. An unknown POST outcome cannot be replayed.
 * A known rejected append may be resumed only after a stable, exact prefix
 * has been read and the user explicitly requests continuation. A visibility
 * conflict before insertion may be recovered only after a new private, empty,
 * owned and stable inspection, followed by explicit continuation.
 */
export class PlaylistOperation {
  readonly #plan: PlaylistPlan;
  #state: PlaylistResult;
  #safeResume = false;
  #running = false;
  constructor(
    plan: PlaylistPlan,
    private readonly emit: (state: PlaylistResult) => void,
  ) {
    if (!validPlan(plan)) throw new PlaylistFailure("validation", true);
    this.#plan = { ...plan, uris: [...plan.uris] };
    this.#state = {
      status: "creating",
      expected: plan.uris.length,
      omitted: plan.omitted,
      acknowledged: 0,
      insertionStarted: false,
      canResume: false,
    };
  }

  get result(): PlaylistResult {
    return this.#state;
  }
  #set(update: Partial<PlaylistResult>) {
    this.#state = { ...this.#state, canResume: false, ...update };
    this.emit(this.#state);
  }

  async start(gateway: PlaylistGateway) {
    if (this.#running || this.#state.id || this.#state.status !== "creating")
      return;
    this.#running = true;
    this.#set({ status: "creating" });
    try {
      let id: string;
      try {
        id = await gateway.create(this.#plan);
        if (!validPlaylistId(id)) throw new PlaylistFailure("response");
      } catch (error) {
        const err = failure(error);
        this.#set({
          status: err.rejected ? "failed" : "uncertain",
          reason: err.reason,
        });
        return;
      }
      this.#safeResume = true;
      this.#set({ id, status: "verifying" });
      // Confirm ownership, private visibility and an empty list BEFORE inserting.
      let current = await this.#inspect(gateway);
      if (current === 0) {
        await this.#append(gateway, 0);
        return;
      }
      if (
        this.#state.reason !== "visibilityMismatch" ||
        !this.#safeResume ||
        !gateway.repairPrivacy
      )
        return;
      // Only this initial, explicitly confirmed creation may repair privacy.
      this.#set({ status: "privatizing" });
      let repaired: boolean;
      try {
        repaired = await gateway.repairPrivacy(id);
      } catch (error) {
        const reason = failure(error).reason;
        if (
          [
            "ownerMismatch",
            "collaborationMismatch",
            "snapshotChanged",
            "initialContent",
          ].includes(reason)
        ) {
          this.#safeResume = false;
          this.#set({ status: "conflict", reason });
        } else {
          this.#set({
            status: "conflict",
            reason: "visibilityMismatch",
            privacyRepairFailed: true,
          });
        }
        return;
      }
      // Never infer privacy from the update response; always read again.
      current = await this.#inspect(gateway);
      if (repaired && current === 0 && this.#state.canResume)
        await this.#append(gateway, 0);
      else if (this.#state.reason === "visibilityMismatch")
        this.#set({ privacyRepairFailed: true });
    } finally {
      this.#running = false;
    }
  }

  async check(gateway: PlaylistGateway) {
    if (this.#running || !this.#state.id || this.#state.status === "success")
      return;
    this.#running = true;
    try {
      await this.#inspect(gateway);
    } finally {
      this.#running = false;
    }
  }

  async resume(gateway: PlaylistGateway) {
    if (
      this.#running ||
      !this.#state.canResume ||
      !this.#state.id ||
      this.#state.verified === undefined
    )
      return;
    const previouslyVerified = this.#state.verified;
    this.#running = true;
    try {
      const current = await this.#inspect(gateway);
      // A changed prefix requires a fresh explicit confirmation.
      if (current === previouslyVerified && this.#state.canResume)
        await this.#append(gateway, current);
    } finally {
      this.#running = false;
    }
  }

  async #append(gateway: PlaylistGateway, start: number) {
    const id = this.#state.id!;
    this.#safeResume = false;
    this.#set({
      status: "adding",
      insertionStarted: true,
      acknowledged: start,
      verified: undefined,
      reason: undefined,
    });
    for (
      let offset = start;
      offset < this.#plan.uris.length;
      offset += WRITE_BATCH
    ) {
      const batch = this.#plan.uris.slice(offset, offset + WRITE_BATCH);
      try {
        await gateway.append(id, batch);
        this.#set({ acknowledged: offset + batch.length });
      } catch (error) {
        const err = failure(error);
        this.#safeResume = err.rejected;
        this.#set({ reason: err.reason });
        break;
      }
    }
    await this.#inspect(gateway);
  }

  async #inspect(gateway: PlaylistGateway): Promise<number | undefined> {
    this.#set({ status: "verifying", verified: undefined });
    try {
      const actual = await gateway.inspect(
        this.#state.id!,
        this.#plan.uris.length,
      );
      if (!actual.compatible || !exactPrefix(actual.uris, this.#plan.uris)) {
        // Only a privacy conflict before any insertion may be recovered.
        if (
          this.#state.insertionStarted ||
          actual.issue !== "visibilityMismatch" ||
          actual.uris.length !== 0
        )
          this.#safeResume = false;
        this.#set({
          status: "conflict",
          reason: actual.issue ?? "mismatch",
        });
        return;
      }
      const verified = actual.uris.length;
      if (!this.#state.insertionStarted && verified !== 0) {
        this.#safeResume = false;
        this.#set({ status: "conflict", reason: "initialContent" });
        return;
      }
      const success = verified === this.#plan.uris.length;
      const canResume =
        !success && this.#safeResume && verified === this.#state.acknowledged;
      this.#set({
        status: success ? "success" : "partial",
        verified,
        canResume,
        reason:
          success || (canResume && !this.#state.insertionStarted)
            ? undefined
            : this.#state.reason,
      });
      return verified;
    } catch (error) {
      this.#set({ status: "uncertain", reason: failure(error).reason });
      return;
    }
  }
}
