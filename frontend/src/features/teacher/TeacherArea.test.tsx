import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";
import { TeacherArea } from "./TeacherHome";

const TEACHER = {
  role: "teacher",
  id: 1,
  email: "teacher@myway.demo",
  display_name: "Demo Teacher",
};
const CLASSES = [
  {
    id: 1,
    grade: 4,
    section: "A",
    label: "4A",
    students: [
      { id: 1, username: "4A7", roll_number: 7, display_name: null },
      { id: 2, username: "4A24", roll_number: 24, display_name: "Meena (demo)" },
    ],
  },
  { id: 2, grade: 6, section: "B", label: "6B", students: [] },
];

async function fillAndSubmit(email: string, password: string) {
  if (email) await userEvent.type(screen.getByLabelText("Email"), email);
  if (password) await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("Teacher area", () => {
  it("checks the form before contacting the server", async () => {
    const fetchMock = mockApi(SIGNED_OUT);
    renderWithProviders(<TeacherArea />);
    await screen.findByRole("heading", { name: "Teacher sign in" });

    await fillAndSubmit("not-an-email", "");

    expect(screen.getByText("Enter an email like name@school.in.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalledWith("/api/auth/teacher/login", expect.anything());
  });

  it("shows the server's message when the password is wrong", async () => {
    mockApi({
      ...SIGNED_OUT,
      "POST /api/auth/teacher/login": [401, { detail: "Email or password is incorrect." }],
    });
    renderWithProviders(<TeacherArea />);
    await screen.findByRole("heading", { name: "Teacher sign in" });

    await fillAndSubmit("teacher@myway.demo", "wrong-pass");

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
  });

  it("signs in and shows the teacher's classes, with names only where given", async () => {
    const fetchMock = mockApi({
      ...SIGNED_OUT,
      "POST /api/auth/teacher/login": [200, TEACHER],
      "GET /api/teacher/classes": [200, CLASSES],
      "GET /api/teacher/lessons": [200, []],
    });
    const { container } = renderWithProviders(<TeacherArea />);
    await screen.findByRole("heading", { name: "Teacher sign in" });

    await fillAndSubmit(" teacher@myway.demo ", "teach-demo-2027");

    expect(
      await screen.findByRole("heading", { name: "Welcome, Demo Teacher" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Your classes" }));
    expect(await screen.findByRole("heading", { name: "Your classes", level: 1 })).toBeVisible();
    const class4a = (await screen.findByRole("heading", { name: "Class 4A" })).parentElement!;
    expect(within(class4a).getByText("4A24").parentElement).toHaveTextContent(
      "4A24 · Meena (demo)",
    );
    expect(within(class4a).getByText("4A7").parentElement).toHaveTextContent(/^4A7$/);
    expect(screen.getByText("No students yet.")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/teacher/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "teacher@myway.demo", password: "teach-demo-2027" }),
      }),
    );
  });

  it("signs out back to the sign-in form", async () => {
    mockApi({
      ...SIGNED_OUT,
      "GET /api/auth/me": [200, TEACHER],
      "GET /api/teacher/classes": [200, CLASSES],
      "GET /api/teacher/lessons": [200, []],
      "POST /api/auth/logout": [204],
    });
    renderWithProviders(<TeacherArea />);
    await screen.findByRole("heading", { name: "Welcome, Demo Teacher" });

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("heading", { name: "Teacher sign in" })).toBeInTheDocument();
  });

  it("tells a signed-in student this page is not for them", async () => {
    mockApi({
      ...SIGNED_OUT,
      "GET /api/auth/me": [
        200,
        { role: "student", id: 2, username: "4A24", grade: 4, section: "A" },
      ],
    });
    renderWithProviders(<TeacherArea />);

    expect(
      await screen.findByRole("heading", { name: "You are signed in as a student" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("has no detectable accessibility violations on the sign-in form, including errors", async () => {
    mockApi(SIGNED_OUT);
    const { container } = renderWithProviders(<TeacherArea />);
    await screen.findByRole("heading", { name: "Teacher sign in" });
    await fillAndSubmit("", "");

    expect(await axeViolations(container)).toEqual([]);
  });
});
