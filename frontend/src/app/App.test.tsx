import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { App } from "./App";

afterEach(cleanup);

test("renders the initial accessible application shell", () => {
  render(<App />);
  expect(screen.getByRole("main")).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "Playlist Forge", level: 1 }),
  ).toBeTruthy();
});
