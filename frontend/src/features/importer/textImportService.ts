import { MAX_TRACKS, type Track } from "../../domain/track";

export type ImportIssue =
  | { code: "empty" | "too-many"; severity: "error" }
  | { code: "missing-title"; severity: "error"; row: number }
  | {
      code: "missing-artist" | "ambiguous-separator";
      severity: "warning";
      row: number;
    };

export interface ImportResult {
  tracks: Track[];
  issues: ImportIssue[];
}

// Recognize spaced hyphens and typographic dashes, including an explicit
// missing artist or title at either edge. Unspaced punctuation stays intact.
const separator = /(?:^|\s)[-–—](?:\s|$)/u;

/** Parse local text without sorting, deduplicating, or changing song metadata. */
export function importText(
  input: string,
  createId: () => string = () => crypto.randomUUID(),
): ImportResult {
  const rows = input
    .split(/\r\n|\n|\r/u)
    .map((originalText, index) => ({ originalText, row: index + 1 }))
    .filter(({ originalText }) => originalText.trim().length > 0);

  if (rows.length === 0) {
    return { tracks: [], issues: [{ code: "empty", severity: "error" }] };
  }
  if (rows.length > MAX_TRACKS) {
    return { tracks: [], issues: [{ code: "too-many", severity: "error" }] };
  }

  const tracks: Track[] = [];
  const issues: ImportIssue[] = [];

  for (const { originalText, row } of rows) {
    const line = originalText.trim();
    const match = separator.exec(line);
    const artist = match ? line.slice(0, match.index).trim() : "";
    const title = match
      ? line.slice(match.index + match[0].length).trim()
      : line;

    if (!title) {
      issues.push({ code: "missing-title", severity: "error", row });
      continue;
    }
    if (match && !artist) {
      issues.push({ code: "missing-artist", severity: "warning", row });
    }
    if (match && separator.test(title)) {
      issues.push({ code: "ambiguous-separator", severity: "warning", row });
    }
    tracks.push({
      id: createId(),
      title,
      ...(artist ? { artist } : {}),
      source: "text",
      originalText,
      sourceRow: row,
    });
  }

  return { tracks, issues };
}
