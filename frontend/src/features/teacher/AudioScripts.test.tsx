import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../App";
import { timing } from "../../audio/speech";
import { PACK, lessonDetail } from "../../test/lessons";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };

class FakeUtterance {
  text: string;
  voice: unknown = null;
  lang = "";
  rate = 1;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

const HEERA = { name: "Microsoft Heera - English (India)", lang: "en-IN", localService: true };
const ONLINE_TAMIL = { name: "Microsoft Pallavi Online (Natural)", lang: "ta-IN", localService: false };

let spoken: FakeUtterance[];
let synth: { speak: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> };

function installSpeech(voices: unknown[]) {
  spoken = [];
  synth = {
    speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)),
    cancel: vi.fn(),
  };
  vi.stubGlobal("speechSynthesis", {
    ...synth,
    getVoices: () => voices,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
}

function open(lesson = lessonDetail(), version = "accessible") {
  mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, TEACHER],
    "GET /api/teacher/lessons/7": [200, lesson],
  });
  return renderWithProviders(<App />, {
    route: `/teacher/lessons/7?version=${version}&view=audio`,
  });
}

describe("Audio playback", () => {
  const saved = { ...timing };
  beforeEach(() => {
    timing.pause = 0;
    timing.longPause = 0;
  });
  afterEach(() => Object.assign(timing, saved));

  it("reads a script piece by piece with the computer's own voice", async () => {
    const user = userEvent.setup();
    installSpeech([ONLINE_TAMIL, HEERA]);
    open();

    expect(await screen.findByText(/Voice: Microsoft Heera/)).toBeInTheDocument();
    const walkthrough = screen.getByRole("region", { name: "Audio script" });
    await user.click(within(walkthrough).getByRole("button", { name: "Play" }));

    expect(spoken[0]).toMatchObject({ text: "Hello! Today we count.", voice: HEERA, lang: "en-IN", rate: 0.9 });
    expect(within(walkthrough).getByRole("status")).toHaveTextContent("Playing…");
    expect(within(walkthrough).getByText(/Hello! Today we count/).closest("p")).toHaveClass(
      "script-line-current",
    );

    act(() => spoken[0]!.onend!());
    await vi.waitFor(() => expect(spoken).toHaveLength(2));
    expect(spoken[1]!.text).toBe("How many?");
  });

  it("pauses, resumes from the interrupted piece, and stops", async () => {
    const user = userEvent.setup();
    installSpeech([HEERA]);
    open(lessonDetail(), "curiosity");

    const explore = await screen.findByRole("region", { name: "Audio script" });
    await user.selectOptions(screen.getByLabelText("Speed"), "Slow");
    await user.click(within(explore).getByRole("button", { name: "Play" }));
    expect(spoken[0]).toMatchObject({ text: "A puzzle for you.", rate: 0.75 });

    await user.click(within(explore).getByRole("button", { name: "Pause" }));
    expect(synth.cancel).toHaveBeenCalled();
    expect(within(explore).getByRole("status")).toHaveTextContent("Paused");
    // A late end from the cancelled piece must not move on.
    act(() => spoken[0]!.onend!());

    await user.click(within(explore).getByRole("button", { name: "Resume" }));
    expect(spoken).toHaveLength(2);
    expect(spoken[1]!.text).toBe("A puzzle for you.");

    await user.click(within(explore).getByRole("button", { name: "Stop" }));
    expect(within(explore).getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it("says when the computer has no installed voice for the language", async () => {
    installSpeech([HEERA, ONLINE_TAMIL]);
    open(lessonDetail({ language: "ta", pack: { ...PACK, meta: { ...PACK.meta, language: "ta" } } }));

    expect(await screen.findByRole("note")).toHaveTextContent("This computer has no Tamil voice installed.");
    expect(screen.queryByRole("button", { name: /Play/ })).not.toBeInTheDocument();
    // The scripts are still there to read aloud.
    expect(screen.getByText(/Hello! Today we count/)).toBeInTheDocument();
  });

  it("says when the browser cannot read aloud", async () => {
    open();

    expect(await screen.findByRole("note")).toHaveTextContent("This browser cannot read aloud.");
  });

  it("has no accessibility problems", async () => {
    installSpeech([HEERA]);
    const { container } = open();

    await screen.findByRole("button", { name: "Play" });
    expect(await axeViolations(container)).toEqual([]);
  });
});
