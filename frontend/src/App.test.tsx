import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "./App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "./test/render";

describe("App", () => {
  it("offers a teacher and a student entry on the start page", () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Three trails to learn it.");
    const [first, second] = screen.getAllByRole("link", { name: /^I am a/ });
    expect(first).toHaveAccessibleName(/^I am a teacher/);
    expect(first).toHaveAttribute("href", "/teacher");
    expect(second).toHaveAccessibleName(/^I am a student/);
    expect(second).toHaveAttribute("href", "/student");
  });

  it("marks the Tamil and Hindi language names with their languages", () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />);

    expect(screen.getByText("தமிழ்")).toHaveAttribute("lang", "ta");
    expect(screen.getByText("हिन्दी")).toHaveAttribute("lang", "hi");
  });

  it("takes a signed-out teacher to the sign-in form", async () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />);

    await userEvent.click(screen.getByRole("link", { name: /^I am a teacher/ }));

    expect(await screen.findByRole("heading", { name: "Teacher sign in" })).toBeInTheDocument();
  });

  it("takes a signed-out student to the sign-in form, with a way back to the start", async () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />);

    await userEvent.click(screen.getByRole("link", { name: /^I am a student/ }));

    expect(await screen.findByRole("heading", { name: "Student sign in" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Back to start" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Three trails to learn it.");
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
