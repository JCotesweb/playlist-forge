import Papa from "papaparse";
import type { Track } from "../../domain/track";

export type ExportFormat = "csv" | "txt";

export interface ExportFile {
  name: string;
  type: string;
  content: string;
}

// Papa Parse quotes every field and doubles embedded quotes. Independently
// escape formula starters, including whitespace and full-width variants.
const formulaStart = /^(?:[\s\uFEFF]*[=+\-@＝＋－＠]|[\s\uFEFF]*[\t\r\n])/u;

function lineField(value: string): string {
  return value.replace(/[\r\n\u0085\u2028\u2029]+/gu, " ").trim();
}

/** The plain text format matches the text importer and preserves track order. */
export function exportText(tracks: readonly Track[]): string {
  return tracks
    .map((track) => {
      const title = lineField(track.title);
      const artist = lineField(track.artist ?? "");
      return artist ? `${artist} - ${title}` : title;
    })
    .join("\n");
}

/** CSV carries all approved user metadata, but never internal IDs or source rows. */
export function exportCsv(tracks: readonly Track[]): string {
  return (
    "\uFEFF" +
    Papa.unparse(
      {
        fields: ["artist", "title", "album", "version"],
        data: tracks.map((track) => [
          track.artist ?? "",
          track.title,
          track.album ?? "",
          track.version ?? "",
        ]),
      },
      {
        delimiter: ",",
        newline: "\r\n",
        quotes: true,
        escapeFormulae: formulaStart,
      },
    )
  );
}

export function makeExportFile(
  tracks: readonly Track[],
  format: ExportFormat,
): ExportFile {
  return format === "csv"
    ? {
        name: "playlist-forge.csv",
        type: "text/csv;charset=utf-8",
        content: exportCsv(tracks),
      }
    : {
        name: "playlist-forge.txt",
        type: "text/plain;charset=utf-8",
        content: exportText(tracks),
      };
}

// Protect the fixed HTTPS path: encode the entire search term as one segment.
// Omit exceptionally long or empty queries instead of truncating user data.
export function spotifySearchUrl(track: Track): string | null {
  const term = [track.artist ?? "", track.title, track.version ?? ""]
    .map(lineField)
    .filter(Boolean)
    .join(" ");
  if (!term || term === "." || term === ".." || [...term].length > 512)
    return null;
  const unicode = new TextDecoder().decode(new TextEncoder().encode(term));
  return "https://open.spotify.com/search/" + encodeURIComponent(unicode);
}
