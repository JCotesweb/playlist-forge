import { afterEach, expect, test, vi } from "vitest";
import { requestDownload, writeClipboard } from "./browserExport";

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalClipboard)
    Object.defineProperty(navigator, "clipboard", originalClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
});

test("download initiates an anchor, removes it and revokes the temporary URL", () => {
  vi.useFakeTimers();
  const create = vi.fn(() => "blob:local-test");
  const revoke = vi.fn();
  const OriginalURL = URL;
  vi.stubGlobal(
    "URL",
    class extends OriginalURL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.isConnected).toBe(true);
      expect(this.download).toBe("playlist-forge.txt");
      expect(this.href).toBe("blob:local-test");
    });
  requestDownload({
    name: "playlist-forge.txt",
    type: "text/plain;charset=utf-8",
    content: "Tema",
  });
  expect(create).toHaveBeenCalledOnce();
  expect(click).toHaveBeenCalledOnce();
  expect(document.querySelector('a[download="playlist-forge.txt"]')).toBeNull();
  expect(revoke).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(revoke).toHaveBeenCalledWith("blob:local-test");
});

test("clipboard awaits successful write and reports denial or unavailability", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  await expect(writeClipboard("Tema")).resolves.toBeUndefined();
  expect(writeText).toHaveBeenCalledWith("Tema");
  writeText.mockRejectedValueOnce(new Error("denied"));
  await expect(writeClipboard("Tema")).rejects.toThrow("denied");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: undefined,
  });
  await expect(writeClipboard("Tema")).rejects.toThrow("Clipboard unavailable");
});
