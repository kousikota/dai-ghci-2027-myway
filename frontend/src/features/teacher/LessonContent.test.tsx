import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };
const SVG = "<svg viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>";

function tier(name: string) {
  return {
    big_idea: [`${name}: equal groups have the same number in each group.`],
    words: [
      { word: "equal groups", help: `${name} help for equal groups` },
      { word: `${name} word`, help: "only here" },
    ],
    picture: { svg: SVG, caption: "Boxes of cupcakes" },
    example: { title: "Let's see how", steps: ["10 × 3 = 30", "2 × 3 = 6"] },
    try_it: [
      { q: `${name} question one?`, answer: `${name} answer one`, options: ["30", "36"] },
      { q: `${name} question two?`, answer: "", lines: 2 },
    ],
    think: `${name} think prompt`,
  };
}

const PACK = {
  meta: { title: "Equal Groups", subject: "Mathematics", grade: 4, board: "NCERT", language: "en", slug: "equal-groups" },
  symbols: { curiosity: "square", scaffolded: "triangle", accessible: "circle" },
  tiers: { curiosity: tier("Curious"), scaffolded: tier("Steps"), accessible: tier("Easy") },
  exit_ticket: {
    a: [{ q: "Slip A question?", options: ["15", "50"], answer: "50" }],
    b: [{ q: "Slip B question?", options: ["16", "60"], answer: "60" }],
  },
  audio: {
    walkthrough: "Hello! Today we count. [pause]\nHow many? [long pause]\nForty!",
    explore: "A puzzle for you. [pause]",
  },
  teacher: {
    source_summary: "NCERT Class 4 Maths, chapter 9.",
    unsure: [],
    enrichment: ["The bus question goes beyond the book."],
    notes: ["All three handouts use the same picture."],
  },
};

function lessonDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    title: "Equal Groups",
    board: "NCERT",
    grade: 4,
    subject: "maths",
    subject_name: "Mathematics",
    language: "en",
    source: "preset",
    status: "generated",
    created_at: "2026-12-26T09:00:00Z",
    updated_at: "2026-12-26T09:00:00Z",
    published_to: [],
    chapter_id: "ncert-demm109",
    has_image: false,
    source_text: "",
    source_unsure: [],
    pack: PACK,
    report: {
      errors: [],
      warnings: [],
      please_check: [{ kind: "enrichment", message: "The bus question goes beyond the book." }],
    },
    generated_by: "ready-made",
    generation_ms: 3,
    approved_at: null,
    ...overrides,
  };
}

function open(lesson: unknown, route = "/teacher/lessons/7") {
  mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, TEACHER],
    "GET /api/teacher/lessons/7": [200, lesson],
  });
  return renderWithProviders(<App />, { route });
}

describe("Lesson content", () => {
  it("opens on a summary of the lesson", async () => {
    open(lessonDetail());

    const summary = await screen.findByRole("tabpanel", { name: "Summary" });
    expect(screen.getByRole("tab", { name: "Summary" })).toHaveAttribute("aria-selected", "true");
    expect(within(summary).getByText("NCERT Class 4 Maths, chapter 9.")).toBeInTheDocument();
    expect(within(summary).getByText(/^Steps: equal groups/)).toBeInTheDocument();
    // Key words from every pathway, each word once.
    expect(within(summary).getAllByText("equal groups")).toHaveLength(1);
    expect(within(summary).getByText("Curious word")).toBeInTheDocument();
    expect(within(summary).getByRole("heading", { name: "Please check before using" })).toBeInTheDocument();
    for (const name of ["Curiosity Booster", "Scaffolded Learning", "Accessible Learning"]) {
      expect(within(summary).getByRole("heading", { name })).toBeInTheDocument();
    }
  });

  it("shows each handout as the child sees it, with only its corner shape", async () => {
    const user = userEvent.setup();
    open(lessonDetail());

    await user.click(await screen.findByRole("tab", { name: "Worksheets" }));
    const handout = screen.getByRole("article", { name: "Curiosity Booster handout" });
    expect(handout).toHaveTextContent("Curious: equal groups");
    expect(handout).toHaveTextContent("Your turn");
    expect(handout).not.toHaveTextContent(/Curiosity|Booster|answer one/);
    expect(within(handout).getByText("Boxes of cupcakes")).toBeInTheDocument();
    expect(handout.querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);

    await user.click(screen.getByRole("tab", { name: "Accessible Learning" }));
    expect(screen.getByRole("article", { name: "Accessible Learning handout" })).toHaveTextContent(
      "Easy think prompt",
    );
  });

  it("opens a worksheet from the summary and keeps it in the address", async () => {
    const user = userEvent.setup();
    open(lessonDetail());

    const summary = await screen.findByRole("tabpanel", { name: "Summary" });
    await user.click(within(summary).getAllByRole("button", { name: "See the worksheet" })[1]!);
    expect(screen.getByRole("tab", { name: "Worksheets" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("article", { name: "Scaffolded Learning handout" })).toBeInTheDocument();
  });

  it("shows the exit tickets and the teacher key with the answers", async () => {
    const user = userEvent.setup();
    open(lessonDetail(), "/teacher/lessons/7?view=worksheets&sheet=exit");

    expect(await screen.findByRole("article", { name: "Exit ticket A" })).toHaveTextContent("Slip A question?");
    expect(screen.getByRole("article", { name: "Exit ticket B" })).toHaveTextContent("Slip B question?");

    await user.click(screen.getByRole("tab", { name: "Teacher key" }));
    const key = screen.getByRole("tabpanel", { name: "Teacher key" });
    expect(key).toHaveTextContent("Curious answer one");
    expect(key).toHaveTextContent("Open answer");
    expect(key).toHaveTextContent("Slip B question? 60");
    expect(key).toHaveTextContent("All three handouts use the same picture.");
  });

  it("moves between tabs with the arrow keys", async () => {
    const user = userEvent.setup();
    open(lessonDetail());

    (await screen.findByRole("tab", { name: "Summary" })).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Worksheets" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Audio" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows the audio scripts with their pauses", async () => {
    open(lessonDetail(), "/teacher/lessons/7?view=audio");

    const audio = await screen.findByRole("tabpanel", { name: "Audio" });
    const walkthrough = within(audio).getByRole("region", { name: "Walkthrough" });
    expect(walkthrough).toHaveTextContent("Hello! Today we count. pause");
    expect(walkthrough).toHaveTextContent("How many? long pause");
    expect(within(audio).getByRole("region", { name: "Explore more" })).toHaveTextContent("A puzzle for you.");
  });

  it("says when the content is only a placeholder", async () => {
    open(lessonDetail({ generated_by: "fake" }));

    expect(await screen.findByRole("note")).toHaveTextContent("This chapter has no prepared content yet.");
  });

  it("offers to make the content when there is none yet", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      ...SIGNED_OUT,
      "GET /api/auth/me": [200, TEACHER],
      "GET /api/teacher/lessons/7": [200, lessonDetail({ status: "draft", pack: null, report: null })],
      "POST /api/teacher/lessons/7/generate": [200, lessonDetail()],
      "GET /api/teacher/lessons": [200, []],
    });
    renderWithProviders(<App />, { route: "/teacher/lessons/7" });

    await user.click(await screen.findByRole("button", { name: "Make the content" }));
    expect(await screen.findByRole("tabpanel", { name: "Summary" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/teacher/lessons/7/generate", expect.anything());
  });

  it("has no accessibility problems", async () => {
    const { container } = open(lessonDetail(), "/teacher/lessons/7?view=worksheets&sheet=key");

    await screen.findByRole("tabpanel", { name: "Teacher key" });
    expect(await axeViolations(container)).toEqual([]);
  });
});
