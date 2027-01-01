import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import {
  SIGNED_OUT,
  axeViolations,
  mockApi,
  renderWithProviders,
} from "../../test/render";

const TEACHER = {
  role: "teacher",
  id: 1,
  email: "teacher@myway.demo",
  display_name: "Demo Teacher",
};

function chapter(overrides: Record<string, unknown>) {
  const made = {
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
  // One prepared lesson, named like the chapter, when the chapter is ready in any language.
  const parts =
    made.ready_made.length > 0
      ? [
          {
            part: 1,
            name: made.title,
            covers: "What it covers.",
            languages: made.ready_made,
          },
        ]
      : [];
  return { parts, ...made };
}

const TWO_PARTS = [
  {
    part: 1,
    name: "Groups and tens",
    covers: "Equal groups and tens.",
    languages: ["en", "ta"],
  },
  { part: 2, name: "Division", covers: "Sharing equally.", languages: ["en"] },
];

const CLASS_4 = [
  chapter({
    id: "ncert-demm108",
    number: 8,
    title: "Fun with Numbers",
    ready_made: [],
  }),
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

const MY_CLASSES = [
  { id: 1, grade: 4, section: "A", board: "NCERT", label: "4A", students: [] },
  {
    id: 2,
    grade: 6,
    section: "B",
    board: "Samacheer Kalvi",
    label: "6B",
    students: [],
  },
];

const HOME: Parameters<typeof mockApi>[0] = {
  ...SIGNED_OUT,
  "GET /api/auth/me": [200, TEACHER],
  "GET /api/teacher/classes": [200, MY_CLASSES],
  "GET /api/teacher/lessons": [200, []],
  "GET /api/teacher/chapters?board=NCERT&grade=4": [200, CLASS_4],
};

function startForm() {
  return screen.getByRole("region", { name: "Make a new lesson" });
}

async function choosePhoto() {
  await userEvent.click(
    within(startForm()).getByRole("radio", { name: /A photo/ }),
  );
}

describe("Starting a lesson from the teacher home", () => {
  it("shows one form with both ways to start as soon as the teacher signs in", async () => {
    mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });

    expect(
      await screen.findByRole("heading", { name: "Make a new lesson" }),
    ).toBeInTheDocument();
    const form = within(startForm());
    expect(
      form.getByRole("radio", { name: /A textbook chapter/ }),
    ).toBeChecked();
    expect(form.getByRole("radio", { name: /A photo/ })).not.toBeChecked();
    expect(form.getByLabelText("Chapter")).toBeInTheDocument();
    expect(
      form.queryByLabelText(/Upload textbook page/),
    ).not.toBeInTheDocument();
    // The other parts of the home page are one press away, on the strip of icons.
    const rail = within(
      screen.getByRole("navigation", { name: "Teacher pages" }),
    );
    expect(
      rail.getAllByRole("link").map((link) => link.getAttribute("aria-label")),
    ).toEqual([
      "Make a new lesson",
      "Recent lessons",
      "Your classes",
      "Manage students",
    ]);
    expect(
      rail.getByRole("link", { name: "Make a new lesson" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("asks for board and class for a chapter, and the teacher's own class for a photo", async () => {
    mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());

    expect(form.getByLabelText("Board")).toHaveValue("NCERT");
    expect(form.getByRole("option", { name: "Class 4" })).toBeInTheDocument();
    expect(
      form.queryByRole("option", { name: /Class 4A/ }),
    ).not.toBeInTheDocument();

    await choosePhoto();

    expect(form.queryByLabelText("Board")).not.toBeInTheDocument();
    expect(
      await form.findByRole("option", { name: "Class 4A (NCERT)" }),
    ).toBeInTheDocument();
    expect(
      form.getByRole("option", { name: "Class 6B (Samacheer Kalvi)" }),
    ).toBeInTheDocument();
    expect(
      form.queryByRole("option", { name: "Class 4" }),
    ).not.toBeInTheDocument();
    expect(form.getByLabelText("Class")).toHaveValue("");
  });

  it("keeps the subject when the photo's class has it", async () => {
    mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    await choosePhoto();
    expect(form.getByLabelText(/Upload textbook page/)).toBeInTheDocument();
    expect(form.queryByLabelText("Chapter")).not.toBeInTheDocument();

    await userEvent.selectOptions(
      form.getByLabelText("Class"),
      await form.findByRole("option", { name: "Class 4A (NCERT)" }),
    );
    expect(
      await form.findByRole("option", { name: "Mathematics" }),
    ).toBeInTheDocument();
    expect(form.getByLabelText("Subject")).toHaveValue("maths");

    await userEvent.click(
      form.getByRole("radio", { name: /A textbook chapter/ }),
    );
    expect(form.getByLabelText("Board")).toHaveValue("NCERT");
    expect(form.getByLabelText("Class")).toHaveValue("4");
    expect(form.getByLabelText("Subject")).toHaveValue("maths");
  });

  it("marks a sample chapter ready when it has a prepared lesson, and sample when it has none", async () => {
    const samples = [
      chapter({
        id: "sk-4-maths-1",
        number: null,
        title: "Shapes",
        placeholder: true,
        ready_made: [],
      }),
      chapter({
        id: "sk-4-maths-2",
        number: null,
        title: "Division",
        placeholder: true,
        ready_made: ["en"],
      }),
    ];
    mockApi({
      ...HOME,
      "GET /api/teacher/chapters?board=NCERT&grade=4": [200, samples],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );

    expect(
      form.getByRole("option", { name: "Shapes (sample)" }),
    ).toBeInTheDocument();
    expect(
      form.getByRole("option", { name: "Division (ready)" }),
    ).toBeInTheDocument();
  });

  it("picks class, subject, chapter and language, then makes the lesson and opens it", async () => {
    const fetchMock = mockApi({
      ...HOME,
      "POST /api/teacher/lessons/preset": [201, lessonOut(7, "draft")],
      "POST /api/teacher/lessons/7/generate": [200, lessonOut(7, "generated")],
      "GET /api/teacher/lessons/7": [200, lessonOut(7, "generated")],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    expect(
      form.getByRole("option", { name: "8. Fun with Numbers" }),
    ).toBeInTheDocument();
    await userEvent.selectOptions(
      form.getByLabelText("Chapter"),
      "ncert-demm109",
    );
    expect(
      form.getByRole("option", { name: "9. Equal Groups (ready)" }),
    ).toBeInTheDocument();
    expect(
      form.getByText("Ready in English, Tamil, Hindi."),
    ).toBeInTheDocument();
    await userEvent.selectOptions(form.getByLabelText("Language"), "ta");
    await userEvent.click(
      form.getByRole("button", { name: "Make the lesson" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Equal Groups" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ready to review")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/lessons/preset",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          chapter_id: "ncert-demm109",
          language: "ta",
          part: 1,
        }),
      }),
    );
  });

  it("says which part of the chapter a lesson teaches, and asks for it when there are several", async () => {
    const fetchMock = mockApi({
      ...HOME,
      "GET /api/teacher/chapters?board=NCERT&grade=4": [
        200,
        [
          chapter({ parts: TWO_PARTS }),
          chapter({ id: "ncert-demm110", number: 10, title: "Maps" }),
        ],
      ],
      "POST /api/teacher/lessons/preset": [201, lessonOut(7, "draft")],
      "POST /api/teacher/lessons/7/generate": [200, lessonOut(7, "generated")],
      "GET /api/teacher/lessons/7": [200, lessonOut(7, "generated")],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());
    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );

    // A chapter with one prepared lesson says what that lesson covers; there is no part to pick.
    await userEvent.selectOptions(
      form.getByLabelText("Chapter"),
      "ncert-demm110",
    );
    expect(form.getByRole("note")).toHaveTextContent(
      "Maps. This lesson teaches one part of the chapter: What it covers.",
    );
    expect(
      form.queryByLabelText("Part of the chapter"),
    ).not.toBeInTheDocument();

    // A chapter with several: the teacher picks the part.
    await userEvent.selectOptions(
      form.getByLabelText("Chapter"),
      form.getByRole("option", { name: "9. Equal Groups (ready: 2 lessons)" }),
    );
    expect(form.queryByRole("note")).not.toBeInTheDocument();
    await userEvent.click(
      form.getByRole("button", { name: "Make the lesson" }),
    );
    expect(form.getByRole("alert")).toHaveTextContent(
      "Choose which part of the chapter to teach.",
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/teacher/lessons/preset",
      expect.anything(),
    );

    await userEvent.selectOptions(
      form.getByLabelText("Part of the chapter"),
      "2. Division",
    );
    expect(form.getByRole("note")).toHaveTextContent(
      "Equal Groups: Division. This lesson teaches one part of the chapter: Sharing equally.",
    );
    // The languages are those of the chosen part.
    expect(form.getByText("Ready in English.")).toBeInTheDocument();
    await userEvent.click(
      form.getByRole("button", { name: "Make the lesson" }),
    );

    await screen.findByText("Ready to review");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/lessons/preset",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          chapter_id: "ncert-demm109",
          language: "en",
          part: 2,
        }),
      }),
    );
  });

  it("picks a teacher's only class for a photo", async () => {
    mockApi({ ...HOME, "GET /api/teacher/classes": [200, [MY_CLASSES[0]]] });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());
    await choosePhoto();

    await form.findByRole("option", { name: "Mathematics" });
    expect(form.getByLabelText("Class")).toHaveValue("1");
  });

  it("asks a teacher with no classes yet for a board and grade for a photo", async () => {
    mockApi({ ...HOME, "GET /api/teacher/classes": [200, []] });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());
    await choosePhoto();

    expect(form.getByLabelText("Board")).toHaveValue("NCERT");
    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    expect(
      await form.findByRole("option", { name: "Mathematics" }),
    ).toBeInTheDocument();
  });

  it("takes a photo's board from the class", async () => {
    mockApi({
      ...HOME,
      "GET /api/teacher/chapters?board=Samacheer%20Kalvi&grade=6": [
        200,
        [
          chapter({
            id: "tn-6-sci-1",
            board: "Samacheer Kalvi",
            grade: 6,
            subject: "science",
            subject_name: "Science",
            title: "Matter Around Us",
          }),
        ],
      ],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());
    await choosePhoto();

    await userEvent.selectOptions(
      form.getByLabelText("Class"),
      await form.findByRole("option", { name: "Class 6B (Samacheer Kalvi)" }),
    );

    expect(
      await form.findByRole("option", { name: "Science" }),
    ).toBeInTheDocument();
  });

  it("lists only the chosen subject's chapters and disables those without text", async () => {
    mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "The World Around Us" }),
    );

    expect(
      form.queryByRole("option", { name: /Equal Groups/ }),
    ).not.toBeInTheDocument();
    expect(
      form.getByRole("option", { name: "4. Harvest Time (ready)" }),
    ).toBeEnabled();
    expect(
      form.getByRole("option", {
        name: "5. Food for Health (text not downloaded)",
      }),
    ).toBeDisabled();
  });

  it("asks for a chapter before contacting the server", async () => {
    const fetchMock = mockApi(HOME);
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });

    await userEvent.click(
      within(startForm()).getByRole("button", { name: "Make the lesson" }),
    );

    expect(within(startForm()).getByRole("alert")).toHaveTextContent(
      "Choose a board, a class, a subject and a chapter first.",
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/teacher/lessons/preset",
      expect.anything(),
    );
  });

  it("keeps the lesson as a draft and links to it when making the pack fails", async () => {
    mockApi({
      ...HOME,
      "POST /api/teacher/lessons/preset": [201, lessonOut(8, "draft")],
      "POST /api/teacher/lessons/8/generate": [
        409,
        {
          detail:
            "There is no ready-made pack for this lesson in this language yet.",
        },
      ],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());

    await userEvent.selectOptions(form.getByLabelText("Class"), "4");
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    await userEvent.selectOptions(
      form.getByLabelText("Chapter"),
      "ncert-demm108",
    );
    await userEvent.click(
      form.getByRole("button", { name: "Make the lesson" }),
    );

    const alert = await form.findByRole("alert");
    expect(alert).toHaveTextContent(
      "There is no ready-made pack for this lesson in this language yet.",
    );
    expect(
      within(alert).getByRole("link", { name: "open it" }),
    ).toHaveAttribute("href", "/teacher/lessons/8");
  });

  it("uploads a photo with its class, subject and language, then opens the lesson", async () => {
    const fetchMock = mockApi({
      ...HOME,
      "POST /api/teacher/lessons/image": [
        201,
        { ...lessonOut(9, "draft"), source: "image" },
      ],
      "GET /api/teacher/lessons/9": [
        200,
        { ...lessonOut(9, "draft"), source: "image" },
      ],
    });
    renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    const form = within(startForm());
    await choosePhoto();

    const photo = new File(["fake image bytes"], "page.jpg", {
      type: "image/jpeg",
    });
    await userEvent.upload(form.getByLabelText(/Upload textbook page/), photo);
    expect(form.getByText("Chosen: page.jpg")).toBeInTheDocument();
    await userEvent.selectOptions(
      form.getByLabelText("Class"),
      await form.findByRole("option", { name: "Class 4A (NCERT)" }),
    );
    await userEvent.selectOptions(
      form.getByLabelText("Subject"),
      await form.findByRole("option", { name: "Mathematics" }),
    );
    await userEvent.selectOptions(form.getByLabelText("Language"), "hi");
    await userEvent.click(
      form.getByRole("button", { name: "Make the lesson" }),
    );

    expect(await screen.findByText(/From a photo/)).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(
      ([url]) => url === "/api/teacher/lessons/image",
    );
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
    await screen.findByRole("heading", { name: "Make a new lesson" });

    await choosePhoto();
    await userEvent.click(
      within(startForm()).getByRole("button", { name: "Make the lesson" }),
    );

    expect(within(startForm()).getByRole("alert")).toHaveTextContent(
      "Choose a photo, a class and a subject first.",
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/teacher/lessons/image",
      expect.anything(),
    );
  });

  it("has no detectable accessibility violations on the start form", async () => {
    mockApi(HOME);
    const { container } = renderWithProviders(<App />, { route: "/teacher" });
    await screen.findByRole("heading", { name: "Make a new lesson" });
    await userEvent.click(
      within(startForm()).getByRole("button", { name: "Make the lesson" }),
    );
    expect(await axeViolations(container)).toEqual([]);

    await choosePhoto();
    expect(await axeViolations(container)).toEqual([]);
  });
});
