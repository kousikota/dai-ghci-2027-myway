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
  it("starts with what the lesson covers and a choice of versions", async () => {
    open(lessonDetail());

    const versions = await screen.findByRole("tablist", { name: "Versions" });
    const names = within(versions)
      .getAllByRole("tab")
      .map((tab) => tab.querySelector(".version-name")?.textContent);
    expect(names).toEqual([
      "Curiosity Booster CB",
      "Scaffolded Learning SL",
      "Accessible Learning AL",
      "Exit tickets",
      "Teacher key",
    ]);
    for (const tab of within(versions).getAllByRole("tab")) {
      expect(tab).toHaveAttribute("aria-selected", "false");
    }
    expect(screen.getByText("NCERT Class 4 Maths, chapter 9.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Please check before using" })).toBeInTheDocument();
    expect(screen.getByText(/Choose one to see it/)).toBeInTheDocument();
  });

  it("shows each version's own summary", async () => {
    const user = userEvent.setup();
    open(lessonDetail());

    await user.click(await screen.findByRole("tab", { name: /Curiosity Booster/ }));
    const parts = screen.getByRole("tablist", { name: "Curiosity Booster parts" });
    expect(within(parts).getByRole("tab", { name: "Summary" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const summary = screen.getByRole("tabpanel", { name: "Summary" });
    expect(summary).toHaveTextContent("Curious summary of equal groups.");
    expect(summary).toHaveTextContent("Curious word");
    expect(summary).not.toHaveTextContent("Steps word");
    expect(summary).toHaveTextContent("Think about it: 2 questions");

    await user.click(screen.getByRole("tab", { name: /Scaffolded Learning/ }));
    const scaffolded = screen.getByRole("tabpanel", { name: "Summary" });
    expect(scaffolded).toHaveTextContent("Steps summary of equal groups.");
    expect(scaffolded).toHaveTextContent("Your turn: 2 questions, with hints");
  });

  it("shows a version's worksheet as the child sees it, with only its shape", async () => {
    const user = userEvent.setup();
    open(lessonDetail(), "/teacher/lessons/7?version=scaffolded&view=summary");

    await user.click(await screen.findByRole("button", { name: "See the worksheet" }));
    expect(screen.getByRole("tab", { name: "Worksheet" })).toHaveAttribute("aria-selected", "true");
    const handout = screen.getByRole("article", { name: "Scaffolded Learning handout" });
    expect(handout).toHaveTextContent("Steps: equal groups");
    expect(handout).toHaveTextContent("Hint: Count the groups first.");
    expect(handout).not.toHaveTextContent(/Scaffolded|Learning|answer one|explanation/);
    expect(within(handout).getByText("Boxes of cupcakes")).toBeInTheDocument();
    expect(handout.querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  });

  it("shows the curiosity worksheet's two questions to think about", async () => {
    open(lessonDetail(), "/teacher/lessons/7?version=curiosity&view=worksheet");

    const handout = await screen.findByRole("article", { name: "Curiosity Booster handout" });
    expect(handout).toHaveTextContent("Curious think one?");
    expect(handout).toHaveTextContent("Curious think two?");
    expect(handout).not.toHaveTextContent("Hint");
  });

  it("plays each version's own audio script", async () => {
    const user = userEvent.setup();
    open(lessonDetail(), "/teacher/lessons/7?version=curiosity&view=summary");

    await user.click(await screen.findByRole("button", { name: "Listen to the audio" }));
    expect(screen.getByRole("region", { name: "Audio script" })).toHaveTextContent(
      "A puzzle for you. pause",
    );

    await user.click(screen.getByRole("tab", { name: /Accessible Learning/ }));
    await user.click(screen.getByRole("tab", { name: "Audio" }));
    const script = screen.getByRole("region", { name: "Audio script" });
    expect(script).toHaveTextContent("Hello! Today we count. pause");
    expect(script).toHaveTextContent("How many? long pause");
  });

  it("shows the exit tickets and the teacher key with answers and explanations", async () => {
    const user = userEvent.setup();
    open(lessonDetail(), "/teacher/lessons/7?version=exit");

    expect(await screen.findByRole("article", { name: "Exit ticket A" })).toHaveTextContent(
      "Slip A question?",
    );
    expect(screen.getByRole("article", { name: "Exit ticket B" })).toHaveTextContent(
      "Slip B question?",
    );

    await user.click(screen.getByRole("tab", { name: /Teacher key/ }));
    const key = screen.getByRole("tabpanel", { name: /Teacher key/ });
    expect(key).toHaveTextContent("Curious answer one Curious explanation one");
    expect(key).toHaveTextContent("Open answer");
    expect(key).toHaveTextContent("Slip B question? 60");
    expect(key).toHaveTextContent("All three handouts use the same picture.");
  });

  it("moves between versions with the arrow keys", async () => {
    const user = userEvent.setup();
    open(lessonDetail(), "/teacher/lessons/7?version=curiosity");

    (await screen.findByRole("tab", { name: /Curiosity Booster/ })).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Scaffolded Learning/ })).toHaveFocus();
    expect(screen.getByRole("tab", { name: /Scaffolded Learning/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /Teacher key/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("says when the content is only a placeholder", async () => {
    open(lessonDetail({ generated_by: "fake" }));

    expect(await screen.findByRole("note")).toHaveTextContent(
      "This chapter has no prepared content yet.",
    );
  });

  it("offers to make the content when there is none yet", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      ...SIGNED_OUT,
      "GET /api/auth/me": [200, TEACHER],
      "GET /api/teacher/lessons/7": [
        200,
        lessonDetail({ status: "draft", pack: null, report: null }),
      ],
      "POST /api/teacher/lessons/7/generate": [200, lessonDetail()],
      "GET /api/teacher/lessons": [200, []],
    });
    renderWithProviders(<App />, { route: "/teacher/lessons/7" });

    await user.click(await screen.findByRole("button", { name: "Make the content" }));
    expect(await screen.findByRole("tablist", { name: "Versions" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/teacher/lessons/7/generate", expect.anything());
  });

  it("has no accessibility problems", async () => {
    const { container } = open(lessonDetail(), "/teacher/lessons/7?version=scaffolded&view=worksheet");

    await screen.findByRole("article", { name: "Scaffolded Learning handout" });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("has no accessibility problems in the teacher key", async () => {
    const { container } = open(lessonDetail(), "/teacher/lessons/7?version=key");

    await screen.findByRole("heading", { name: "Answers" });
    expect(await axeViolations(container)).toEqual([]);
  });
});
