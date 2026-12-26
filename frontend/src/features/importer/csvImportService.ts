import Papa from "papaparse";
import { MAX_TRACKS, type Track } from "../../domain/track";

export const MAX_CSV_BYTES = 1_000_000;
const delimiters = [",", ";", "\t"] as const;
type Delimiter = (typeof delimiters)[number];
const allowedHeaders = ["artist", "title", "album", "version"] as const;

export type CsvIssue =
  | {
      code:
        | "empty"
        | "too-many"
        | "too-large"
        | "encoding"
        | "read"
        | "missing-header"
        | "missing-title-header";
    }
  | { code: "unknown-header" | "duplicate-header"; column: number }
  | { code: "missing-title" | "column-count" | "syntax"; row: number };

export interface CsvImportResult {
  tracks: Track[];
  issues: CsvIssue[];
  delimiter?: Delimiter;
}

function failure(
  code:
    | "empty"
    | "too-many"
    | "too-large"
    | "encoding"
    | "read"
    | "missing-header"
    | "missing-title-header",
): CsvImportResult {
  return { tracks: [], issues: [{ code }] };
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase();
}

/** Detect delimiter from the header, not from possibly malformed data rows. */
function chooseDelimiter(text: string): Delimiter {
  let best: Delimiter = ",";
  let bestScore = -1;
  for (const delimiter of delimiters) {
    const header =
      Papa.parse<string[]>(text, {
        delimiter,
        preview: 1,
        dynamicTyping: false,
      }).data[0] ?? [];
    const recognized = header.filter((value) =>
      allowedHeaders.some((name) => name === normalizeHeader(value)),
    ).length;
    // Prefer recognized headers, then the wider header. Ties use comma first.
    const score = recognized * 100 + Math.min(header.length, 99);
    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }
  return best;
}

/** Parse rows as arrays, never as objects indexed by untrusted header names. */
export function importCsv(
  input: string,
  createId: () => string = () => crypto.randomUUID(),
): CsvImportResult {
  const text = input.replace(/^\uFEFF/u, "");
  if (!text.trim()) return failure("empty");
  if (text.includes("\u0000")) return failure("encoding");
  const delimiter = chooseDelimiter(text);
  let header: string[] | undefined;
  let previousCursor = 0;
  let row = 0;
  let tooMany = false;
  const rows: { record: string[]; row: number; invalid: boolean }[] = [];
  const issues: CsvIssue[] = [];

  Papa.parse<string[]>(text, {
    delimiter,
    dynamicTyping: false,
    skipEmptyLines: false,
    step: (result, parser) => {
      row += 1;
      const raw = text.slice(previousCursor, result.meta.cursor);
      previousCursor = result.meta.cursor;
      if (result.errors.length) issues.push({ code: "syntax", row });
      if (row === 1) {
        header = result.data;
        return;
      }
      // Ignore truly blank records, not explicitly quoted empty fields.
      if (result.data.length === 1 && !raw.trim()) return;
      rows.push({
        record: result.data,
        row,
        invalid: result.errors.length > 0,
      });
      if (rows.length > MAX_TRACKS) {
        tooMany = true;
        parser.abort();
      }
    },
  });
  if (tooMany) return failure("too-many");
  if (!header || header.every((value) => !value.trim()))
    return failure("missing-header");
  const headers = header.map(normalizeHeader);
  const seen = new Set<string>();
  for (const [index, name] of headers.entries()) {
    if (!allowedHeaders.some((allowed) => allowed === name))
      issues.push({ code: "unknown-header", column: index + 1 });
    if (seen.has(name))
      issues.push({ code: "duplicate-header", column: index + 1 });
    seen.add(name);
  }
  if (!headers.includes("title")) issues.push({ code: "missing-title-header" });
  if (
    issues.some(
      (issue) =>
        issue.code === "unknown-header" ||
        issue.code === "duplicate-header" ||
        issue.code === "missing-title-header",
    )
  ) {
    return { tracks: [], issues, delimiter };
  }
  if (!rows.length && !issues.length) return { ...failure("empty"), delimiter };

  const titleIndex = headers.indexOf("title");
  const artistIndex = headers.indexOf("artist");
  const albumIndex = headers.indexOf("album");
  const versionIndex = headers.indexOf("version");
  const tracks: Track[] = [];
  for (const { record, row, invalid } of rows) {
    if (invalid) continue;
    if (record.length !== headers.length) {
      issues.push({ code: "column-count", row });
      continue;
    }
    const title = record[titleIndex].trim();
    if (!title) {
      issues.push({ code: "missing-title", row });
      continue;
    }
    const artist = record[artistIndex]?.trim();
    const album = record[albumIndex]?.trim();
    const version = record[versionIndex]?.trim();
    tracks.push({
      id: createId(),
      title,
      ...(artist ? { artist } : {}),
      ...(album ? { album } : {}),
      ...(version ? { version } : {}),
      source: "csv",
      sourceRow: row,
    });
  }
  return { tracks, issues, delimiter };
}

/** Decode UTF-8 (optional BOM) or UTF-16 with BOM without silent replacement. */
export function decodeCsv(bytes: Uint8Array): string {
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? "utf-16le"
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? "utf-16be"
        : "utf-8";
  return new TextDecoder(encoding, { fatal: true }).decode(bytes);
}

/** Check size before reading; no network, object URLs, or persistent storage. */
export async function readCsvFile(file: Blob): Promise<CsvImportResult> {
  if (file.size > MAX_CSV_BYTES) return failure("too-large");
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return failure("read");
  }
  let text: string;
  try {
    text = decodeCsv(bytes);
  } catch {
    return failure("encoding");
  }
  return importCsv(text);
}
