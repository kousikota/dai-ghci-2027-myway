import { act, fireEvent, screen, within } from "@testing-library/react";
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
    timing.speedChange = 0;
  });
  afterEach(() => Object.assign(timing, saved));

  it("reads a script piece by piece with the computer's own voice", async () => {
    const user = userEvent.setup();
    installSpeech([ONLINE_TAMIL, HEERA]);
    open();

    expect(await screen.findByText(/Voice: Microsoft Heera/)).toBeInTheDocument();
    const walkthrough = screen.getByRole("region", { name: "Audio script" });
    await user.click(within(walkthrough).getByRole("button", { name: "Play" }));
    expect(within(walkthrough).getByRole("button", { name: "Pause" })).toBeInTheDocument();

    expect(spoken[0]).toMatchObject({
      text: "Hello! Today we count.",
      voice: HEERA,
      lang: "en-IN",
      rate: 1,
    });
    expect(within(walkthrough).getByRole("status")).toHaveTextContent("Playing…");
    expect(within(walkthrough).getByText(/Hello! Today we count/).closest("p")).toHaveClass(
      "script-line-current",
    );

    act(() => spoken[0]!.onend!());
    await vi.waitFor(() => expect(spoken).toHaveLength(2));
    expect(spoken[1]!.text).toBe("How many?");
  });

  it("pauses, and plays on from the interrupted piece", async () => {
    const user = userEvent.setup();
    installSpeech([HEERA]);
    open(lessonDetail(), "curiosity");

    const player = within(await screen.findByRole("group", { name: "Audio player" }));
    await user.click(player.getByRole("button", { name: /^Speed 1x/ }));
    expect(player.getByRole("button", { name: /^Speed 1\.5x/ })).toHaveTextContent("1.5×");
    await user.click(player.getByRole("button", { name: "Play" }));
    expect(spoken[0]).toMatchObject({ text: "A puzzle for you.", rate: 1.5 });

    await user.click(player.getByRole("button", { name: "Pause" }));
    expect(synth.cancel).toHaveBeenCalled();
    expect(player.getByRole("status")).toHaveTextContent("Paused");
    // A late end from the cancelled piece must not move on.
    act(() => spoken[0]!.onend!());

    await user.click(player.getByRole("button", { name: "Play" }));
    expect(spoken).toHaveLength(2);
    expect(spoken[1]!.text).toBe("A puzzle for you.");
    expect(player.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("steps the speed through 1x, 1.5x and 2x, and uses it at once while playing", async () => {
    const user = userEvent.setup();
    installSpeech([HEERA]);
    open();

    const player = within(await screen.findByRole("group", { name: "Audio player" }));
    await user.click(player.getByRole("button", { name: "Play" }));
    expect(spoken[0]).toMatchObject({ text: "Hello! Today we count.", rate: 1 });

    // The sentence being read starts again at the new speed.
    await user.click(player.getByRole("button", { name: /^Speed 1x/ }));
    await vi.waitFor(() => expect(spoken).toHaveLength(2));
    expect(spoken[1]).toMatchObject({ text: "Hello! Today we count.", rate: 1.5 });
    // The piece that was cut short must not move the reading on.
    act(() => spoken[0]!.onend!());
    expect(spoken).toHaveLength(2);

    await user.click(player.getByRole("button", { name: /^Speed 1\.5x/ }));
    await vi.waitFor(() => expect(spoken).toHaveLength(3));
    expect(spoken[2]).toMatchObject({ text: "Hello! Today we count.", rate: 2 });

    // After 2x it goes round to 1x again. While paused, the change waits for Play.
    await user.click(player.getByRole("button", { name: "Pause" }));
    await user.click(player.getByRole("button", { name: /^Speed 2x/ }));
    expect(player.getByRole("button", { name: /^Speed 1x/ })).toHaveTextContent("1×");
    expect(spoken).toHaveLength(3);
    await user.click(player.getByRole("button", { name: "Play" }));
    expect(spoken[3]).toMatchObject({ text: "Hello! Today we count.", rate: 1 });
  });

  it("goes back or forward with the bar, and shows the time", async () => {
    const user = userEvent.setup();
    installSpeech([HEERA]);
    open();

    const player = within(await screen.findByRole("group", { name: "Audio player" }));
    const bar = player.getByRole("slider", { name: "Place in the audio" });
    expect(bar).toHaveValue("0");
    expect(bar).toHaveAttribute("aria-valuetext", expect.stringMatching(/^0:00 of \d:\d\d$/));

    // Moved before playing: it waits there, and Play starts from that sentence.
    fireEvent.change(bar, { target: { value: "1" } });
    expect(spoken).toHaveLength(0);
    expect(player.getByRole("status")).toHaveTextContent("Paused");
    await user.click(player.getByRole("button", { name: "Play" }));
    expect(spoken[0]!.text).toBe("How many?");
    expect(bar).toHaveValue("1");

    // Moved while playing: reading carries on from the new place.
    fireEvent.change(bar, { target: { value: "0" } });
    expect(spoken[1]!.text).toBe("Hello! Today we count.");
    expect(player.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    act(() => spoken[1]!.onend!());
    await vi.waitFor(() => expect(spoken).toHaveLength(3));
    expect(bar).toHaveValue("1");

    // It reads on to the last sentence, and at the end the bar goes back to the start.
    act(() => spoken[2]!.onend!());
    await vi.waitFor(() => expect(spoken).toHaveLength(4));
    expect(spoken[3]!.text).toBe("Forty!");
    expect(bar).toHaveValue("2");
    act(() => spoken[3]!.onend!());
    await vi.waitFor(() => expect(bar).toHaveValue("0"));
    expect(player.getByRole("button", { name: "Play" })).toBeInTheDocument();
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
