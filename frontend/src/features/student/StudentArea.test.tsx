import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";
import { StudentArea } from "./StudentHome";

const STUDENT = {
  role: "student",
  id: 2,
  username: "4A24",
  grade: 4,
  section: "A",
  roll_number: 24,
};

async function fillAndSubmit(username: string, password: string) {
  if (username) await userEvent.type(screen.getByLabelText(/Username/), username);
  if (password) await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("Student area", () => {
  it("explains the username format when it is wrong", async () => {
    const fetchMock = mockApi(SIGNED_OUT);
    renderWithProviders(<StudentArea />);
    await screen.findByRole("heading", { name: "Student sign in" });

    await fillAndSubmit("Meena", "kite17");

    expect(
      screen.getByText("Your username is your class and roll number, like 4A24."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith("/api/auth/student/login", expect.anything());
  });

  it("signs in with a lowercase username and shows the student's class", async () => {
    const fetchMock = mockApi({
      ...SIGNED_OUT,
      "POST /api/auth/student/login": [200, STUDENT],
      "GET /api/student/topics": [200, []],
    });
    renderWithProviders(<StudentArea />);
    await screen.findByRole("heading", { name: "Student sign in" });

    await fillAndSubmit("4a24", "kite17");

    expect(await screen.findByRole("heading", { name: "Hello, 4A24!" })).toBeInTheDocument();
    expect(screen.getByText("Class 4A")).toBeInTheDocument();
    // The account menu shows the student's own details, and never a name.
    const menu = screen.getByLabelText("Your account").closest("details")!;
    await userEvent.click(screen.getByLabelText("Your account"));
    expect(menu).toHaveAttribute("open");
    expect(menu).toHaveTextContent("Username4A24");
    expect(menu).toHaveTextContent("Roll number24");
    expect(menu).toHaveTextContent("SectionA");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/student/login",
      expect.objectContaining({ body: JSON.stringify({ username: "4A24", password: "kite17" }) }),
    );
  });

  it("shows the server's message when the password is wrong", async () => {
    mockApi({
      ...SIGNED_OUT,
      "POST /api/auth/student/login": [401, { detail: "Username or password is incorrect." }],
    });
    renderWithProviders(<StudentArea />);
    await screen.findByRole("heading", { name: "Student sign in" });

    await fillAndSubmit("4A24", "nope99");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Username or password is incorrect.",
    );
  });

  it("shows a friendly message when the server cannot be reached", async () => {
    mockApi({ ...SIGNED_OUT, "GET /api/auth/me": [503, "not json"] });
    renderWithProviders(<StudentArea />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong (error 503). Please try again.",
    );
  });

  it("has no detectable accessibility violations on the sign-in form", async () => {
    mockApi(SIGNED_OUT);
    const { container } = renderWithProviders(<StudentArea />);
    await screen.findByRole("heading", { name: "Student sign in" });

    expect(await axeViolations(container)).toEqual([]);
  });
});
