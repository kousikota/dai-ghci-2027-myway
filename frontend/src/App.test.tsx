import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { App } from "./App";
import { axeViolations, mockFetchJson, renderWithProviders } from "./test/render";

const healthy = mockFetchJson(200, { status: "ok", version: "0.1.0", environment: "test" });

describe("App", () => {
  it("offers a teacher and a student entry on the start page", () => {
    vi.stubGlobal("fetch", vi.fn(healthy));
    renderWithProviders(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Learn your way");
    expect(screen.getByRole("link", { name: "I am a teacher" })).toHaveAttribute("href", "/teacher");
    expect(screen.getByRole("link", { name: "I am a student" })).toHaveAttribute("href", "/student");
  });

  it("navigates to the teacher area", async () => {
    vi.stubGlobal("fetch", vi.fn(healthy));
    renderWithProviders(<App />);

    await userEvent.click(screen.getByRole("link", { name: "I am a teacher" }));

    expect(screen.getByRole("heading", { level: 1, name: "Teacher" })).toBeInTheDocument();
  });

  it("shows a not-found page for unknown routes", () => {
    vi.stubGlobal("fetch", vi.fn(healthy));
    renderWithProviders(<App />, { route: "/nowhere" });

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("has no detectable accessibility violations on the start page", async () => {
    vi.stubGlobal("fetch", vi.fn(healthy));
    const { container } = renderWithProviders(<App />);
    await screen.findByText(/Connected/);

    expect(await axeViolations(container)).toEqual([]);
  });
});
