import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { lessonDetail } from "../../test/lessons";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = {
  role: "teacher",
  id: 1,
  email: "teacher@myway.demo",
  display_name: "Demo Teacher",
};

const SHARED = lessonDetail({
  status: "published",
  approved_at: "2026-12-26T10:00:00Z",
  published_to: [{ class_id: 1, label: "4A", published_at: "2026-12-26T10:00:00Z" }],
});

function slip(answers: string[], correct: number, feeling: string | null = null) {
  return { answers, correct, total: 1, feeling, submitted_at: "2026-12-27T09:00:00Z" };
}

const RESULTS = {
  lesson_id: 7,
  title: "Equal Groups",
  classes: [
    {
      class_id: 1,
      label: "4A",
      students: [
        {
          student_id: 1,
          username: "4A7",
          display_name: null,
          slip_a: slip(["15"], 0, "hard"),
          slip_b: slip([" 60 "], 1, "easy"),
        },
        {
          student_id: 2,
          username: "4A24",
          display_name: "Asha",
          slip_a: slip(["50"], 1),
          slip_b: slip(["16"], 0, "okay"),
        },
        { student_id: 3, username: "4A9", display_name: null, slip_a: null, slip_b: null },
      ],
    },
  ],
};

function open(lesson: unknown, results: unknown = RESULTS) {
  const fetchMock = mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, TEACHER],
    "GET /api/teacher/lessons/7/results": [200, results],
    "GET /api/teacher/lessons/7": [200, lesson],
    "GET /api/teacher/lessons": [200, []],
    "GET /api/teacher/classes": [200, []],
  });
  const view = renderWithProviders(<App />, { route: "/teacher/lessons/7" });
  return { fetchMock, ...view };
}

describe("Exit ticket results", () => {
  it("is not shown before the lesson is shared", async () => {
    const { fetchMock } = open(lessonDetail({ status: "generated" }));

    await screen.findByRole("heading", { name: "Share with your classes" });
    expect(screen.queryByRole("heading", { name: "Exit ticket results" })).toBeNull();
    const asked = fetchMock.mock.calls.map(([url]) => String(url));
    expect(asked.some((url) => url.includes("/results"))).toBe(false);
  });

  it("counts the answers and marks each question with its answer", async () => {
    open(SHARED);

    const fourA = within(await screen.findByRole("region", { name: "Class 4A" }));
    expect(fourA.getByText(/Before you start:/).parentElement).toHaveTextContent(
      "Before you start: 2 of 3 answered",
    );
    expect(fourA.getByText(/When you finish:/).parentElement).toHaveTextContent(
      "When you finish: 2 of 3 answered",
    );
    expect(fourA.getByText("Answer: 50")).toBeInTheDocument();
    expect(fourA.getByText("Answer: 60")).toBeInTheDocument();
    expect(fourA.getAllByText("1 of 2 right")).toHaveLength(2);
  });

  it("lists each student's answers, with names only where agreed", async () => {
    open(SHARED);

    const table = within(await screen.findByRole("table", { name: /class 4A/ }));
    const asha = within(table.getByRole("row", { name: /Asha/ }));
    expect(asha.getAllByText(/of 1 right/).map((e) => e.textContent)).toEqual([
      "1 of 1 right",
      "0 of 1 right",
    ]);
    expect(asha.getByText(/16/)).toHaveTextContent("16 (not right)");
    expect(table.getByRole("row", { name: /4A7/ })).toBeInTheDocument();
    expect(table.queryByText(/4A24/)).toBeNull();
    expect(within(table.getByRole("row", { name: /4A9/ })).getAllByText("Not yet")).toHaveLength(2);
  });

  it("shows how each slip felt, for the class and for each student", async () => {
    open(SHARED);

    const before = (await screen.findByText("Before you start:")).parentElement;
    expect(before).toHaveTextContent(/Easy 0.*Okay 0.*Hard 1/);
    const after = screen.getByText("When you finish:").parentElement;
    expect(after).toHaveTextContent(/Easy 1.*Okay 1.*Hard 0/);

    const table = within(screen.getByRole("table", { name: /class 4A/ }));
    const asha = within(table.getByRole("row", { name: /Asha/ }));
    // Asha chose no face before the lesson, and "Okay" after it.
    expect(asha.getAllByText(/Felt:/)).toHaveLength(1);
    expect(asha.getByText(/Felt:/)).toHaveTextContent("Okay");
  });

  it("names the students who may need help after the lesson", async () => {
    open(SHARED);

    const note = await screen.findByText("May need help:");
    expect(note.parentElement).toHaveTextContent(/May need help: Asha \(/);
    expect(note.parentElement).not.toHaveTextContent("4A7");
  });

  it("checks again for new answers", async () => {
    const { fetchMock } = open(SHARED);
    await screen.findByRole("region", { name: "Class 4A" });
    const before = fetchMock.mock.calls.filter(([url]) => String(url).includes("/results"));

    await userEvent.click(screen.getByRole("button", { name: "Check for new answers" }));

    await screen.findByRole("button", { name: "Check for new answers" });
    const after = fetchMock.mock.calls.filter(([url]) => String(url).includes("/results"));
    expect(after.length).toBe(before.length + 1);
  });

  it("says when a class has no students", async () => {
    open(SHARED, {
      ...RESULTS,
      classes: [{ class_id: 1, label: "4A", students: [] }],
    });

    expect(await screen.findByText("There are no students in this class yet.")).toBeVisible();
  });

  it("has no accessibility problems", async () => {
    const { container } = open(SHARED);
    await screen.findByRole("table", { name: /class 4A/ });

    expect(await axeViolations(container)).toEqual([]);
  });
});
