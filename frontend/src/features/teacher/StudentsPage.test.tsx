import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = {
  role: "teacher",
  id: 1,
  email: "teacher@myway.demo",
  display_name: "Demo Teacher",
};
const CLASSES = [
  {
    id: 1,
    label: "4A",
    grade: 4,
    section: "A",
    board: "NCERT",
    students: [{ id: 1, username: "4A7", roll_number: 7, display_name: null }],
  },
];
const SIGNED_IN: Parameters<typeof mockApi>[0] = {
  ...SIGNED_OUT,
  "GET /api/auth/me": [200, TEACHER],
  "GET /api/teacher/classes": [200, CLASSES],
  "GET /api/teacher/lessons": [200, []],
  "GET /api/teacher/chapters": [200, []],
};

async function fillIn(grade: string, section: string, roll: string) {
  await userEvent.selectOptions(await screen.findByLabelText("Class"), grade);
  await userEvent.type(screen.getByLabelText("Section"), section);
  await userEvent.type(screen.getByLabelText("Roll number"), roll);
}

describe("The teacher's account menu", () => {
  it("shows who is signed in, and the icon strip leads to the students page", async () => {
    mockApi(SIGNED_IN);
    renderWithProviders(<App />, { route: "/teacher" });

    const menu = (await screen.findByLabelText("Your account")).closest("details")!;
    expect(menu).not.toHaveAttribute("open");
    await userEvent.click(screen.getByLabelText("Your account"));
    expect(menu).toHaveAttribute("open");
    expect(menu).toHaveTextContent("Demo Teacher");
    expect(menu).toHaveTextContent("teacher@myway.demo");
    expect(await within(menu).findByText("1 class")).toBeInTheDocument();
    expect(within(menu).getByText("1 student")).toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: "Sign out" })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(menu).not.toHaveAttribute("open");

    // "Manage students" is reached from the strip of icons, not from this menu.
    expect(within(menu).queryByRole("link", { name: "Manage students" })).toBeNull();
    await userEvent.click(screen.getByRole("link", { name: "Manage students" }));
    expect(await screen.findByRole("heading", { name: "Manage students" })).toBeInTheDocument();
  });
});

describe("Changing a password", () => {
  it("lets the signed-in teacher change their own password from the account menu", async () => {
    const fetchMock = mockApi({ ...SIGNED_IN, "POST /api/auth/password": [204, null] });
    renderWithProviders(<App />, { route: "/teacher" });

    await userEvent.click(await screen.findByLabelText("Your account"));
    await userEvent.click(screen.getByText("Change password"));
    await userEvent.click(screen.getByRole("button", { name: "Save the new password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type your current password.");

    await userEvent.type(screen.getByLabelText("Current password"), "teach-demo-2027");
    await userEvent.type(screen.getByLabelText("New password"), "abc");
    await userEvent.click(screen.getByRole("button", { name: "Save the new password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 6 characters");

    await userEvent.type(screen.getByLabelText("New password"), "defgh");
    await userEvent.click(screen.getByRole("button", { name: "Save the new password" }));

    expect(await screen.findByText("Your password is changed.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/password",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ current_password: "teach-demo-2027", new_password: "abcdefgh" }),
      }),
    );
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("shows the server's message when the current password is wrong", async () => {
    mockApi({
      ...SIGNED_IN,
      "POST /api/auth/password": [422, { detail: "The current password is not right." }],
    });
    renderWithProviders(<App />, { route: "/teacher" });

    await userEvent.click(await screen.findByLabelText("Your account"));
    await userEvent.type(screen.getByLabelText("Current password"), "wrong-one");
    await userEvent.type(screen.getByLabelText("New password"), "abcdefgh");
    await userEvent.click(screen.getByRole("button", { name: "Save the new password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("current password is not right");
  });

  it("lets the teacher choose a class and a student and change the password, shown once", async () => {
    const fetchMock = mockApi({
      ...SIGNED_IN,
      "PUT /api/teacher/students/1/password": [204, null],
    });
    renderWithProviders(<App />, { route: "/teacher/students" });

    const panel = within(
      (await screen.findByRole("heading", { name: "Change a student's password" })).closest(
        "section",
      )!,
    );
    expect(panel.getByLabelText("Student")).toBeDisabled();
    await userEvent.click(panel.getByRole("button", { name: "Change the password" }));
    expect(panel.getByRole("alert")).toHaveTextContent("Choose the class.");

    await userEvent.selectOptions(await panel.findByLabelText("Student's class"), "Class 4A");
    await userEvent.selectOptions(panel.getByLabelText("Student"), "4A7");
    const box = panel.getByLabelText("New password");
    expect((box as HTMLInputElement).value).toMatch(/^[a-z]+[0-9]{2}$/);
    await userEvent.clear(box);
    await userEvent.type(box, "abc");
    await userEvent.click(panel.getByRole("button", { name: "Change the password" }));
    expect(panel.getByRole("alert")).toHaveTextContent("at least 6 characters");

    await userEvent.type(box, "def12");
    await userEvent.click(panel.getByRole("button", { name: "Change the password" }));

    const done = (await panel.findByRole("heading", { name: "The password for 4A7 is changed" }))
      .parentElement!;
    expect(done).toHaveTextContent("abcdef12");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/students/1/password",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ password: "abcdef12" }) }),
    );
    expect(panel.getByLabelText("Student")).toHaveValue("");
  });
});

describe("Adding a student", () => {
  it("shows the username as it is typed, adds the student and shows the password once", async () => {
    const fetchMock = mockApi({
      ...SIGNED_IN,
      "POST /api/teacher/students": [
        201,
        {
          student: { id: 9, username: "5B14", roll_number: 14, display_name: null },
          class_label: "5B",
          class_created: true,
        },
      ],
    });
    renderWithProviders(<App />, { route: "/teacher/students" });

    await fillIn("5", "b", "14");
    expect(screen.getByText("5B14")).toBeInTheDocument();
    const password = screen.getByLabelText("Password");
    expect((password as HTMLInputElement).value).toMatch(/^[a-z]+[0-9]{2}$/);
    await userEvent.clear(password);
    await userEvent.type(password, "robin35");
    await userEvent.click(screen.getByRole("button", { name: "Add the student" }));

    const done = (await screen.findByRole("heading", { name: "Student 5B14 is added" }))
      .parentElement!;
    expect(done).toHaveTextContent("Class 5B is new and was added too.");
    expect(done).toHaveTextContent("robin35");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/students",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ grade: 5, section: "B", roll_number: 14, password: "robin35" }),
      }),
    );
    // Ready for the next student of the same class, with a fresh password.
    expect(screen.getByLabelText("Roll number")).toHaveValue("");
    expect(screen.getByLabelText("Section")).toHaveValue("b");
  });

  it("asks for what is missing before sending anything", async () => {
    const fetchMock = mockApi(SIGNED_IN);
    renderWithProviders(<App />, { route: "/teacher/students" });

    await userEvent.click(await screen.findByRole("button", { name: "Add the student" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the class.");

    await fillIn("4", "A", "0");
    await userEvent.click(screen.getByRole("button", { name: "Add the student" }));
    expect(screen.getByRole("alert")).toHaveTextContent("number from 1 to 999");
    expect(fetchMock).not.toHaveBeenCalledWith("/api/teacher/students", expect.anything());
  });

  it("shows the server's message when the student cannot be added", async () => {
    mockApi({
      ...SIGNED_IN,
      "POST /api/teacher/students": [
        422,
        { detail: "Class 4A already has a student with roll number 7." },
      ],
    });
    renderWithProviders(<App />, { route: "/teacher/students" });

    await fillIn("4", "A", "7");
    await userEvent.click(screen.getByRole("button", { name: "Add the student" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("already has a student");
  });

  it("lists the classes, open, and has no accessibility problems", async () => {
    mockApi(SIGNED_IN);
    const page = renderWithProviders(<App />, { route: "/teacher/students" });

    const classes = (await screen.findByText("1 class, 1 student")).closest("details")!;
    expect(classes).toHaveAttribute("open");
    expect(within(classes).getByText("4A7")).toBeInTheDocument();
    expect(await axeViolations(page.container)).toEqual([]);
  });
});
