import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../App";
import { timing } from "../../audio/speech";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const STUDENT = {
  role: "student",
  id: 2,
  username: "4A24",
  grade: 4,
  section: "A",
  roll_number: 24,
};

function summary(
  id: number,
  title: string,
  answered: string[] = [],
  more: Record<string, unknown> = {},
) {
  return {
    chapter: null,
    chapter_part: 1,
    ...more,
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

/** A stand-in for the device's voice: it records what it is asked to say, and how fast. */
function installVoice() {
  const spoken: { text: string; rate: number; onend: (() => void) | null }[] = [];
  class FakeUtterance {
    text: string;
    voice: unknown = null;
    lang = "";
    rate = 1;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  vi.stubGlobal("speechSynthesis", {
    speak: (utterance: FakeUtterance) => spoken.push(utterance),
    cancel: () => {},
    getVoices: () => [{ name: "Heera", lang: "en-IN", localService: true }],
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return spoken;
}

describe("Student screens", () => {
  const savedTiming = { ...timing };
  afterEach(() => {
    Object.assign(timing, savedTiming);
    // Close the page first: it stops the voice as it goes, so the voice must still be there.
    cleanup();
    vi.unstubAllGlobals();
  });

  it("lets the student change the speed and the place while listening", async () => {
    const user = userEvent.setup();
    timing.pause = 0;
    timing.speedChange = 0;
    const spoken = installVoice();
    signedIn();
    renderWithProviders(<App />, { route: "/student/topics/3/trails/read_and_listen" });

    const listen = within(await screen.findByRole("region", { name: "Listen" }));
    const player = within(listen.getByRole("group", { name: "Audio player" }));
    expect(player.getByRole("button", { name: /^Speed 1x/ })).toHaveTextContent("1×");

    await user.click(player.getByRole("button", { name: "Play" }));
    expect(spoken[0]).toMatchObject({ text: "Hello from Read and listen.", rate: 1 });

    // Each press of the speed button gives the next speed: 1x, 1.5x, 2x. The sentence being
    // read starts again at the new speed, without waiting for the next one.
    await user.click(player.getByRole("button", { name: /^Speed 1x/ }));
    await user.click(player.getByRole("button", { name: /^Speed 1\.5x/ }));
    expect(player.getByRole("button", { name: /^Speed 2x/ })).toHaveTextContent("2×");
    await vi.waitFor(() => expect(spoken.at(-1)).toMatchObject({ rate: 2 }));
    expect(spoken.at(-1)!.text).toBe("Hello from Read and listen.");

    const before = spoken.length;
    act(() => spoken.at(-1)!.onend!());
    await vi.waitFor(() => expect(spoken).toHaveLength(before + 1));
    expect(spoken.at(-1)).toMatchObject({ text: "Let us count.", rate: 2 });

    // The bar goes back to the start of the audio.
    const bar = player.getByRole("slider", { name: "Place in the audio" });
    expect(bar).toHaveValue("1");
    fireEvent.change(bar, { target: { value: "0" } });
    expect(spoken.at(-1)!.text).toBe("Hello from Read and listen.");
  });

  it("shows progress, and the new lessons grouped by subject and chapter", async () => {
    const maths = { subject: "maths", subject_name: "Mathematics" };
    const science = { subject: "science", subject_name: "Science" };
    signedIn({
      // Newest first, as the server sends them.
      "GET /api/student/topics": [
        200,
        [
          summary(9, "Equal Groups: Sharing equally", [], {
            chapter: "Equal Groups",
            chapter_part: 6,
          }),
          summary(8, "Stars", ["a"], { ...science, chapter: "Beyond Earth" }),
          summary(7, "Equal Groups: Groups and tens", [], { chapter: "Equal Groups" }),
          summary(6, "Hours and minutes", ["a", "b"], { chapter: "Ticking Clocks" }),
          summary(5, "Equal Groups: Doubling", ["a", "b"], {
            chapter: "Equal Groups",
            chapter_part: 3,
          }),
          summary(4, "My photo page", [], maths),
        ],
      ],
    });
    renderWithProviders(<App />, { route: "/student" });

    const progress = within(await screen.findByRole("region", { name: "My progress" }));
    expect(progress.getByText("2 of 6")).toBeInTheDocument();
    const bar = progress.getByRole("progressbar", { name: "Lessons finished" });
    expect(bar).toHaveAttribute("value", "2");
    expect(bar).toHaveAttribute("max", "6");

    const trail = within(screen.getByRole("region", { name: "My trail" }));
    const tabs = trail.getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["New (3)", "In progress (1)", "Finished (2)"]);
    // New is shown first.
    expect(trail.getByRole("tab", { name: "New (3)" })).toHaveAttribute("aria-selected", "true");
    expect(trail.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Mathematics",
    ]);
    // Chapters where they first appeared; a chapter's parts in book order, named without the
    // chapter in front; the count is of all the chapter's lessons.
    expect(trail.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "My photo page",
      "Equal Groups",
    ]);
    expect(trail.getByText("1 of 3 finished")).toBeInTheDocument();
    expect(trail.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "→My photo pageNew",
      "→Groups and tensNew",
      "→Sharing equallyNew",
    ]);
    expect(trail.getByRole("link", { name: /Groups and tens/ })).toHaveAttribute(
      "href",
      "/student/topics/7",
    );
    expect(screen.getByText(/7 exit tickets/)).toBeInTheDocument();
  });

  it("shows the lessons in progress and the finished ones on their own tabs", async () => {
    const user = userEvent.setup();
    signedIn({
      "GET /api/student/topics": [
        200,
        [
          summary(8, "Stars", ["a"], { subject: "science", subject_name: "Science" }),
          summary(6, "Hours and minutes", ["a", "b"], { chapter: "Ticking Clocks" }),
          summary(5, "Equal Groups: Doubling", ["a", "b"], {
            chapter: "Equal Groups",
            chapter_part: 3,
          }),
        ],
      ],
    });
    renderWithProviders(<App />, { route: "/student" });
    const trail = within(await screen.findByRole("region", { name: "My trail" }));

    // No new lessons, so the first tab with lessons is shown.
    expect(await trail.findByRole("tab", { name: "In progress (1)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(trail.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "→StarsIn progress",
    ]);

    await user.click(trail.getByRole("tab", { name: "Finished (2)" }));
    expect(trail.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "Equal Groups",
      "Ticking Clocks",
    ]);
    // A finished lesson can be opened again.
    expect(trail.getByRole("link", { name: /Doubling/ })).toHaveAttribute(
      "href",
      "/student/topics/5",
    );
    expect(trail.getByRole("link", { name: /Doubling/ })).toHaveTextContent("✓DoublingFinished");

    await user.click(trail.getByRole("tab", { name: "New (0)" }));
    expect(trail.getByText("No new lessons just now.")).toBeInTheDocument();
    expect(trail.queryByRole("link")).not.toBeInTheDocument();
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
    // Three steps down the page: a slip, the trails, the other slip.
    const steps = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(steps).toEqual(["Before you start", "Pick a trail", "When you finish"]);
    const trails = within(screen.getByRole("region", { name: "Pick a trail" }));
    const names = trails.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(["Explore more", "Step by step", "Read and listen"]);
    expect(screen.getByRole("link", { name: "Open Step by step" })).toHaveAttribute(
      "href",
      "/student/topics/3/trails/step_by_step",
    );
    expect(
      screen.getByRole("link", { name: "Before you start: answer the questions" }),
    ).toHaveAttribute("href", "/student/topics/3/exit/a");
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
    const faces = within(screen.getByRole("group", { name: "How did this feel?" }));
    expect(faces.getAllByRole("radio").map((face) => face.getAttribute("value"))).toEqual([
      "easy",
      "okay",
      "hard",
    ]);
    await userEvent.click(faces.getByRole("radio", { name: "Hard" }));
    await userEvent.click(screen.getByRole("button", { name: "Send my answers" }));

    expect(await screen.findByRole("heading", { name: "Thank you!" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/student/topics/3/exit-tickets/a",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ answers: ["50", "12"], feeling: "hard" }),
      }),
    );
  });

  it("sends a slip without a face when the student chooses none", async () => {
    const fetchMock = signedIn({
      "POST /api/student/topics/3/exit-tickets/a": [
        201,
        { slip: "a", submitted_at: "2026-12-26T11:00:00Z" },
      ],
    });
    renderWithProviders(<App />, { route: "/student/topics/3/exit/a" });

    await userEvent.click(await screen.findByRole("radio", { name: "50" }));
    await userEvent.type(screen.getByLabelText("2. Write 3 × 4."), "12");
    await userEvent.click(screen.getByRole("button", { name: "Send my answers" }));

    expect(await screen.findByRole("heading", { name: "Thank you!" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/student/topics/3/exit-tickets/a",
      expect.objectContaining({
        body: JSON.stringify({ answers: ["50", "12"], feeling: null }),
      }),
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
