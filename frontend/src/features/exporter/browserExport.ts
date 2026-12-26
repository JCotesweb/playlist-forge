import type { ExportFile } from "./exportService";

/** Request a local download. The browser does not confirm saving to disk. */
export function requestDownload(file: ExportFile): void {
  const url = URL.createObjectURL(
    new Blob([file.content], { type: file.type }),
  );
  const anchor = document.createElement("a");
  try {
    anchor.href = url;
    anchor.download = file.name;
    document.body.append(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    // Allow time for the browser to consume the URL before releasing it.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Only called directly from a click; success requires the browser's promise. */
export async function writeClipboard(text: string): Promise<void> {
  if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
  await navigator.clipboard.writeText(text);
}
