import { beforeEach, afterEach, vi } from "vitest";
beforeEach(() => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["es-ES"]);
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});
