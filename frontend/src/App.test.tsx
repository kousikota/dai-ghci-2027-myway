import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "./App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "./test/render";

describe("App", () => {
  it("offers a teacher and a student entry on the start page", () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Learn your way");
    expect(screen.getByRole("link", { name: "I am a teacher" })).toHaveAttribute("href", "/teacher");
    expect(screen.getByRole("link", { name: "I am a student" })).toHaveAttribute("href", "/student");
  });

  it("takes a signed-out teacher to the sign-in form", async () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />);

    await userEvent.click(screen.getByRole("link", { name: "I am a teacher" }));

    expect(await screen.findByRole("heading", { name: "Teacher sign in" })).toBeInTheDocument();
  });

  it("shows a not-found page for unknown routes", () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />, { route: "/nowhere" });

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  it("has no detectable accessibility violations on the start page", async () => {
    mockApi(SIGNED_OUT);
    const { container } = renderWithProviders(<App />);
    await screen.findByText(/Connected/);

    expect(await axeViolations(container)).toEqual([]);
  });
});
