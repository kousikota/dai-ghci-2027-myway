import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };

function chapter(overrides: Record<string, unknown>) {
  return {
    id: "ncert-demm109",
    board: "NCERT",
    grade: 4,
    subject: "maths",
    subject_name: "Mathematics",
    title: "Equal Groups",
    book: "Math-Magic",
    number: 9,
    source_url: null,
    placeholder: false,
    text_available: true,
    ready_made: ["en", "ta", "hi"],
    ...overrides,
  };
}

const CLASS_4 = [
  chapter({ id: "ncert-demm108", number: 8, title: "Fun with Numbers", ready_made: [] }),
  chapter({}),
  chapter({
    id: "ncert-deev104",
    subject: "evs",
    subject_name: "The World Around Us",
    number: 4,
    title: "Harvest Time",
    ready_made: ["en"],
  }),
  chapter({
    id: "ncert-deev105",
    subject: "evs",
    subject_name: "The World Around Us",
    number: 5,
    title: "Food for Health",
    text_available: false,
    ready_made: [],
  }),
];

function lessonOut(id: number, status: string) {
  return {
    id,
    title: "Equal Groups",
    board: "NCERT",
    grade: 4,
    subject: "maths",
    subject_name: "Mathematics",
    language: "ta",
    source: "preset",
    status,
    created_at: "2026-12-24T09:00:00Z",
    updated_at: "2026-12-24T09:00:00Z",
    published_to: [],
    chapter_id: "ncert-demm109",
    has_image: false,
    source_text: "",
    source_unsure: [],
    pack: null,
    report: null,
    generated_by: null,
    generation_ms: null,
    approved_at: null,
  };
}

const HOME: Parameters<typeof mockApi>[0] = {
  ...SIGNED_OUT,
  "GET /api/auth/me": [200, TEACHER],
  "GET /api/teacher/classes": [200, []],
  "GET /api/teacher/lessons": [200, []],
  "GET /api/teacher/chapters?board=NCERT&grade=4": [200, CLASS_4],
};

function chapterForm() {
  return screen.getByRole("region", { name: "Choose a chapter" });
}

function photoForm() {
  return screen.getByRole("region", { name: "Upload a photo" });
}

describe("Starting a lesson from the teacher home", () => {
  it("shows both ways to start as soon as the teacher signs in", async () => {
    mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });

    expect(await screen.findByRole("heading", { name: "Choose a chapter" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Upload a photo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Recent lessons" })).toBeInTheDocument();
  });

  it("picks class, subject, chapter and language, then makes the lesson and opens it", async () => {
    const fetchMock = mockApi({
      ...HOME,
      "POST /api/teacher/lessons/preset": [201, lessonOut(7, "draft")],
      "POST /api/teacher/lessons/7/generate": [200, lessonOut(7, "generated")],
      "GET /api/teacher/lessons/7": [200, lessonOut(7, "generated")],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Choose a chapter" });
    const form = within(chapterForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    expect(form.getByRole("option", { name: "8. Fun with Numbers" })).toBeInTheDocument();
    await userEvent.selectOptions(form.getByLabelText("Chapter"), "ncert-demm109");
    expect(form.getByRole("option", { name: "9. Equal Groups (ready)" })).toBeInTheDocument();
    expect(form.getByText("Ready in English, Tamil, Hindi.")).toBeInTheDocument();
    await userEvent.selectOptions(form.getByLabelText("Language"), "ta");
    await userEvent.click(form.getByRole("button", { name: "Make the lesson" }));

    expect(await screen.findByRole("heading", { name: "Equal Groups" })).toBeInTheDocument();
    expect(screen.getByText("Ready to review")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/lessons/preset",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ chapter_id: "ncert-demm109", language: "ta" }),
      }),
    );
  });

  it("lists only the chosen subject's chapters and disables those without text", async () => {
    mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Choose a chapter" });
    const form = within(chapterForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "The World Around Us" }),
    );

    expect(form.queryByRole("option", { name: /Equal Groups/ })).not.toBeInTheDocument();
    expect(form.getByRole("option", { name: "4. Harvest Time (ready)" })).toBeEnabled();
    expect(form.getByRole("option", { name: "5. Food for Health (text not downloaded)" })).toBeDisabled();
  });

  it("asks for a chapter before contacting the server", async () => {
    const fetchMock = mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Choose a chapter" });

    await userEvent.click(within(chapterForm()).getByRole("button", { name: "Make the lesson" }));

    expect(within(chapterForm()).getByRole("alert")).toHaveTextContent(
      "Choose a class, a subject and a chapter first.",
    );
    expect(fetchMock).not.toHaveBeenCalledWith("/api/teacher/lessons/preset", expect.anything());
  });

  it("keeps the lesson as a draft and links to it when making the pack fails", async () => {
    mockApi({
      ...HOME,
      "POST /api/teacher/lessons/preset": [201, lessonOut(8, "draft")],
      "POST /api/teacher/lessons/8/generate": [
        409,
        { detail: "There is no ready-made pack for this lesson in this language yet." },
      ],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Choose a chapter" });
    const form = within(chapterForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    await userEvent.selectOptions(form.getByLabelText("Chapter"), "ncert-demm108");
    await userEvent.click(form.getByRole("button", { name: "Make the lesson" }));

    const alert = await form.findByRole("alert");
    expect(alert).toHaveTextContent("There is no ready-made pack for this lesson in this language yet.");
    expect(within(alert).getByRole("link", { name: "open it" })).toHaveAttribute(
      "href",
      "/teacher/lessons/8",
    );
  });

  it("uploads a photo with its class, subject and language, then opens the lesson", async () => {
    const fetchMock = mockApi({
      ...HOME,
      "POST /api/teacher/lessons/image": [201, { ...lessonOut(9, "draft"), source: "image" }],
      "GET /api/teacher/lessons/9": [200, { ...lessonOut(9, "draft"), source: "image" }],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Upload a photo" });
    const form = within(photoForm());

    const photo = new File(["fake image bytes"], "page.jpg", { type: "image/jpeg" });
    await userEvent.upload(form.getByLabelText("Photo"), photo);
    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    await userEvent.selectOptions(form.getByLabelText("Language"), "hi");
    await userEvent.click(form.getByRole("button", { name: "Upload and read" }));

    expect(await screen.findByText(/From a photo/)).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([url]) => url === "/api/teacher/lessons/image");
    const sent = call?.[1]?.body as FormData;
    expect(sent.get("board")).toBe("NCERT");
    expect(sent.get("grade")).toBe("4");
    expect(sent.get("subject")).toBe("maths");
    expect(sent.get("language")).toBe("hi");
    expect((sent.get("image") as File).name).toBe("page.jpg");
  });

  it("asks for a photo, class and subject before uploading", async () => {
    const fetchMock = mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Upload a photo" });

    await userEvent.click(within(photoForm()).getByRole("button", { name: "Upload and read" }));

    expect(within(photoForm()).getByRole("alert")).toHaveTextContent(
      "Choose a photo, a class and a subject first.",
    );
    expect(fetchMock).not.toHaveBeenCalledWith("/api/teacher/lessons/image", expect.anything());
  });

  it("has no detectable accessibility violations on the start forms", async () => {
    mockApi(HOME);
    const { container } = renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Choose a chapter" });
    await userEvent.click(within(chapterForm()).getByRole("button", { name: "Make the lesson" }));

    expect(await axeViolations(container)).toEqual([]);
  });
});
