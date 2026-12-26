import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { lessonDetail } from "../../test/lessons";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };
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
