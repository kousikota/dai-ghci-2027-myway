import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

async function fill(name: string, email: string, password: string, confirm: string) {
  if (name) await userEvent.type(screen.getByLabelText("Your name"), name);
  if (email) await userEvent.type(screen.getByLabelText("School email"), email);
  if (password) await userEvent.type(screen.getByLabelText(/^Password/), password);
  if (confirm) await userEvent.type(screen.getByLabelText("Type the password again"), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("Teacher sign-up (preview)", () => {
  it("is reached from the teacher sign-in page and links back to it", async () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Teacher sign in" });

    await userEvent.click(screen.getByRole("link", { name: "Create a teacher account" }));

    expect(screen.getByRole("heading", { name: "Create a teacher account" })).toBeInTheDocument();
    expect(screen.getByText(/sign-up is not open yet/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Sign in" }));
    expect(await screen.findByRole("heading", { name: "Teacher sign in" })).toBeInTheDocument();
  });

  it("checks every field", async () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />, { route: "/teacher/sign-up" });

    await fill("", "not-an-email", "short", "different");

    expect(screen.getByText("Enter your name.")).toBeInTheDocument();
    expect(screen.getByText("Enter an email like name@school.in.")).toBeInTheDocument();
    expect(screen.getByText("Use at least 8 characters.")).toBeInTheDocument();
    expect(screen.getByText("The two passwords do not match.")).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-invalid", "true");
  });

  it("says plainly that no account was created, and sends nothing to the server", async () => {
    const fetchMock = mockApi(SIGNED_OUT);
    renderWithProviders(<App />, { route: "/teacher/sign-up" });

    await fill("Asha Rao", "asha@school.in", "trail-2027", "trail-2027");

    expect(screen.getByRole("heading", { name: "Thank you, Asha Rao" })).toBeInTheDocument();
    expect(screen.getByText(/Teacher sign-up opens in a later version/)).toBeInTheDocument();
    const calls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(calls.every((url) => url === "/api/health" || url === "/api/auth/me")).toBe(true);
  });

  it("has no detectable accessibility violations, including errors", async () => {
    mockApi(SIGNED_OUT);
    const { container } = renderWithProviders(<App />, { route: "/teacher/sign-up" });
    await screen.findByText(/Connected/);
    await fill("", "", "", "");

    expect(await axeViolations(container)).toEqual([]);
  });
});
