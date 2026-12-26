import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };

function lesson(overrides: Record<string, unknown>) {
  return {
    id: 1,
    title: "Equal Groups",
    board: "NCERT",
    grade: 4,
    subject: "maths",
    subject_name: "Maths",
    language: "en",
    source: "preset",
    status: "draft",
    created_at: "2026-12-20T09:00:00Z",
    updated_at: "2026-12-24T09:00:00Z",
    published_to: [],
    ...overrides,
  };
}

const LESSONS = [
  lesson({
    id: 3,
    title: "Journey of a River",
    grade: 5,
    subject: "evs",
    subject_name: "The World Around Us",
    language: "ta",
    status: "published",
    published_to: [{ class_id: 1, label: "4A", published_at: "2026-12-24T10:00:00Z" }],
  }),
  lesson({ id: 2, title: "Photo of page 12", source: "image", status: "generated" }),
  lesson({ id: 1 }),
];

const SIGNED_IN: Parameters<typeof mockApi>[0] = {
  ...SIGNED_OUT,
  "GET /api/auth/me": [200, TEACHER],
  "GET /api/teacher/classes": [200, []],
};

describe("Teacher lessons", () => {
  it("lists the teacher's lessons with their details and status in words", async () => {
    mockApi({ ...SIGNED_IN, "GET /api/teacher/lessons": [200, LESSONS] });
    renderWithProviders(<App />, { route: "/teacher" });

    const items = await screen.findAllByRole("listitem");
    const river = items.find((item) => within(item).queryByText("Journey of a River"))!;
    expect(within(river).getByRole("link", { name: "Journey of a River" })).toHaveAttribute(
      "href",
      "/teacher/lessons/3",
    );
    expect(river).toHaveTextContent("Class 5 · The World Around Us · Tamil · From the textbook");
    expect(river).toHaveTextContent("Updated 24 Dec 2026 · Published to 4A");
    expect(within(river).getByText("Published")).toBeInTheDocument();

    const photo = items.find((item) => within(item).queryByText("Photo of page 12"))!;
    expect(photo).toHaveTextContent("From a photo");
    expect(within(photo).getByText("Ready to review")).toBeInTheDocument();
  });

  it("explains how to start when there are no lessons", async () => {
    mockApi({ ...SIGNED_IN, "GET /api/teacher/lessons": [200, []] });
    renderWithProviders(<App />, { route: "/teacher" });

    expect(await screen.findByText(/No lessons yet/)).toBeInTheDocument();
  });

  it("shows the server's message when the lessons cannot be loaded", async () => {
    mockApi({ ...SIGNED_IN, "GET /api/teacher/lessons": [500, { detail: "Database is busy." }] });
    renderWithProviders(<App />, { route: "/teacher" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Database is busy.");
  });

  it("opens a lesson and shows its details", async () => {
    mockApi({
      ...SIGNED_IN,
      "GET /api/teacher/lessons/3": [
        200,
        {
          ...LESSONS[0],
          chapter_id: "ncert-eeev102",
          has_image: false,
          source_text: "",
          source_unsure: [],
          pack: null,
          report: null,
          generated_by: null,
          generation_ms: null,
          approved_at: null,
        },
      ],
    });
    renderWithProviders(<App />, { route: "/teacher/lessons/3" });

    expect(await screen.findByRole("heading", { name: "Journey of a River" })).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(
      screen.getByText("NCERT · Class 5 · The World Around Us · Tamil · From the textbook"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to your lessons" })).toHaveAttribute(
      "href",
      "/teacher",
    );
  });

  it("says a lesson is not found for another teacher's lesson or a bad link", async () => {
    mockApi({ ...SIGNED_IN, "GET /api/teacher/lessons/9": [404, { detail: "Lesson not found." }] });
    const first = renderWithProviders(<App />, { route: "/teacher/lessons/9" });
    expect(await screen.findByRole("heading", { name: "Lesson not found" })).toBeInTheDocument();
    first.unmount();

    renderWithProviders(<App />, { route: "/teacher/lessons/abc" });
    expect(await screen.findByRole("heading", { name: "Lesson not found" })).toBeInTheDocument();
  });

  it("asks for sign-in before showing a lesson", async () => {
    mockApi(SIGNED_OUT);
    renderWithProviders(<App />, { route: "/teacher/lessons/3" });

    expect(await screen.findByRole("heading", { name: "Teacher sign in" })).toBeInTheDocument();
  });

  it("has no detectable accessibility violations on the lesson list", async () => {
    mockApi({ ...SIGNED_IN, "GET /api/teacher/lessons": [200, LESSONS] });
    const { container } = renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByText("Journey of a River");

    expect(await axeViolations(container)).toEqual([]);
  });
});
