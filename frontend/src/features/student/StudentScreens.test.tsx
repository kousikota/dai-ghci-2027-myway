import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const STUDENT = { role: "student", id: 2, username: "4A24", grade: 4, section: "A" };

function summary(id: number, title: string, answered: string[] = []) {
  return {
    id,
    title,
    subject: "maths",
    subject_name: "Mathematics",
    grade: 4,
    language: "en",
    published_at: `2026-12-2${id}T10:00:00Z`,
    answered,
  };
}

function version(key: string, name: string) {
  return {
    key,
    name,
    content: {
      summary: [`${name} summary.`],
      big_idea: [`${name} big idea.`],
      words: [{ word: "equal groups", help: "the same number in each" }],
      example: { title: "", steps: ["10 × 3 = 30"] },
      try_it: [{ q: `${name} question?`, hints: ["Count first."], lines: 1, options: null }],
      think: [`${name} think.`],
      audio: `Hello from ${name}. [pause]\nLet us count.`,
    },
  };
}

const TOPIC = {
  ...summary(3, "Equal Groups"),
  board: "NCERT",
  versions: [
    version("explore", "Explore more"),
    version("step_by_step", "Step by step"),
    version("read_and_listen", "Read and listen"),
  ],
  exit_ticket: {
    a: [
      { q: "How many in 5 groups of 10?", hints: [], lines: null, options: ["15", "50"] },
      { q: "Write 3 × 4.", hints: [], lines: 1, options: null },
    ],
    b: [{ q: "How many in 6 groups of 10?", hints: [], lines: null, options: ["16", "60"] }],
  },
};

function signedIn(routes: Parameters<typeof mockApi>[0] = {}) {
  return mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, STUDENT],
    "GET /api/student/topics": [
      200,
      [summary(4, "Fun with Numbers", ["a", "b"]), summary(3, "Equal Groups")],
    ],
    "GET /api/student/topics/3": [200, TOPIC],
    ...routes,
  });
}

describe("Student screens", () => {
  it("shows the lessons shared with the class as stops on a trail, oldest first", async () => {
    signedIn();
    renderWithProviders(<App />, { route: "/student" });

    const trail = within(await screen.findByRole("region", { name: "My trail" }));
    const stops = await trail.findAllByRole("listitem");
    expect(stops[0]).toHaveTextContent("Stop 1 · Mathematics");
    expect(stops[0]).toHaveTextContent("Equal Groups");
    expect(stops[0]).toHaveTextContent("New");
    expect(stops[1]).toHaveTextContent("Fun with Numbers");
    expect(stops[1]).toHaveTextContent("Finished");
    expect(trail.getByRole("link", { name: /Equal Groups/ })).toHaveAttribute(
      "href",
      "/student/topics/3",
    );
    expect(screen.getByText(/2 exit tickets/)).toBeInTheDocument();
  });

  it("says when nothing has been shared yet", async () => {
    signedIn({ "GET /api/student/topics": [200, []] });
    renderWithProviders(<App />, { route: "/student" });

    expect(await screen.findByText(/when your teacher shares them/)).toBeInTheDocument();
  });

  it("offers the three trails by activity name, and the exit ticket", async () => {
    signedIn();
    renderWithProviders(<App />, { route: "/student/topics/3" });

    expect(await screen.findByRole("heading", { name: "Equal Groups" })).toBeInTheDocument();
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names).toEqual(["Explore more", "Step by step", "Read and listen", "Exit ticket"]);
    expect(screen.getByRole("link", { name: "Open Step by step" })).toHaveAttribute(
      "href",
      "/student/topics/3/trails/step_by_step",
    );
    expect(screen.getByRole("link", { name: "Before you start" })).toHaveAttribute(
      "href",
      "/student/topics/3/exit/a",
    );
    // Never the teacher's names for the versions.
    expect(screen.queryByText(/Curiosity|Scaffolded|Accessible/)).not.toBeInTheDocument();
  });

  it("shows a trail's summary, worksheet and the words to listen to", async () => {
    signedIn();
    renderWithProviders(<App />, { route: "/student/topics/3/trails/read_and_listen" });

    expect(
      await screen.findByText("Read and listen", { selector: ".trail-name" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Read and listen summary.")).toBeInTheDocument();
    const sheet = within(screen.getByRole("article", { name: "Read and listen: worksheet" }));
    expect(sheet.getByText("Read and listen big idea.")).toBeInTheDocument();
    expect(sheet.getByText("Read and listen question?")).toBeInTheDocument();
    expect(screen.getByText("Hello from Read and listen.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Print or save as PDF" })).toBeInTheDocument();
  });

  it("answers an exit ticket slip and thanks the student", async () => {
    const fetchMock = signedIn({
      "POST /api/student/topics/3/exit-tickets/a": [
        201,
        { slip: "a", submitted_at: "2026-12-26T11:00:00Z" },
      ],
    });
    renderWithProviders(<App />, { route: "/student/topics/3/exit/a" });

    await userEvent.click(await screen.findByRole("button", { name: "Send my answers" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Answer every question first.");

    await userEvent.click(screen.getByRole("radio", { name: "50" }));
    await userEvent.type(screen.getByLabelText("2. Write 3 × 4."), "12");
    await userEvent.click(screen.getByRole("button", { name: "Send my answers" }));

    expect(await screen.findByRole("heading", { name: "Thank you!" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/student/topics/3/exit-tickets/a",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ answers: ["50", "12"] }) }),
    );
  });

  it("does not ask again for a slip already answered", async () => {
    signedIn({ "GET /api/student/topics/3": [200, { ...TOPIC, answered: ["a"] }] });
    renderWithProviders(<App />, { route: "/student/topics/3/exit/a" });

    expect(
      await screen.findByRole("heading", { name: "You have answered these already" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send my answers" })).not.toBeInTheDocument();
  });

  it("explains a lesson that is not on the student's trail", async () => {
    signedIn({ "GET /api/student/topics/9": [404, { detail: "Topic not found." }] });
    renderWithProviders(<App />, { route: "/student/topics/9" });

    expect(
      await screen.findByRole("heading", { name: "This lesson is not on your trail" }),
    ).toBeInTheDocument();
  });

  it("has no accessibility problems on the trail, a lesson and an exit ticket", async () => {
    signedIn();
    const home = renderWithProviders(<App />, { route: "/student" });
    await screen.findAllByText("Equal Groups");
    expect(await axeViolations(home.container)).toEqual([]);
    home.unmount();

    const topic = renderWithProviders(<App />, { route: "/student/topics/3" });
    await screen.findByRole("heading", { name: "Equal Groups" });
    expect(await axeViolations(topic.container)).toEqual([]);
    topic.unmount();

    const trail = renderWithProviders(<App />, { route: "/student/topics/3/trails/explore" });
    await screen.findByRole("article", { name: "Explore more: worksheet" });
    expect(await axeViolations(trail.container)).toEqual([]);
    trail.unmount();

    const exit = renderWithProviders(<App />, { route: "/student/topics/3/exit/a" });
    await screen.findByRole("button", { name: "Send my answers" });
    expect(await axeViolations(exit.container)).toEqual([]);
  });
});
