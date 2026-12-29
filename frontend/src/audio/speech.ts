import type { Language } from "../api/lessons";

// Audio scripts are read by the browser's own speech engine (Web Speech API). Only voices
// installed on the computer are used: "online" voices send the text to a cloud service, which
// the prototype avoids (see docs/implementation-plan.md, constraints).

/** Silence for the script's [pause] and [long pause] marks, in milliseconds. Tests shorten it. */
/** speedChange: how long to wait after the last change of speed before the sentence being read
 * starts again at the new speed, so pressing the speed button twice restarts it once. */
export const timing = { pause: 700, longPause: 2500, speedChange: 250 };

/** The speeds a listener can choose, in the order the speed button steps through them. 1 is the
 * voice's own pace. */
export const SPEEDS = [1, 1.5, 2];

/** About how many letters a voice reads in a second at its own pace. */
const LETTERS_PER_SECOND = 14;

const LOCALES: Record<Language, string[]> = {
  en: ["en-IN", "en-GB", "en-US"],
  ta: ["ta-IN", "ta-LK", "ta-SG"],
  hi: ["hi-IN"],
};

export const LANGUAGE_VOICE_NAMES: Record<Language, string> = {
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
};

export function speechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    "SpeechSynthesisUtterance" in window
  );
}

function locale(voice: SpeechSynthesisVoice) {
  return voice.lang.replace("_", "-").toLowerCase();
}

/** The best installed voice for a language: Indian first, then any voice of that language. */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  language: Language,
): SpeechSynthesisVoice | null {
  const local = voices.filter((voice) => voice.localService);
  for (const wanted of LOCALES[language]) {
    const match = local.find((voice) => locale(voice) === wanted.toLowerCase());
    if (match) return match;
  }
  return local.find((voice) => locale(voice).split("-")[0] === language) ?? null;
}

export interface Segment {
  text: string;
  /** Silence after the text, in milliseconds. */
  pauseMs: number;
  /** The script line the text belongs to, for highlighting. */
  line: number;
}

/** Turn split script lines into the pieces to speak, one per text between pauses. */
export function toSegments(
  lines: { text: string; pause: "" | "pause" | "long pause" }[][],
): Segment[] {
  return lines.flatMap((parts, line) =>
    parts.map((part) => ({
      text: part.text,
      pauseMs:
        part.pause === "long pause"
          ? timing.longPause
          : part.pause === "pause"
            ? timing.pause
            : 250,
      line,
    })),
  );
}

/** About how long the pieces take to read at a speed, with their silences. The browser's voice
 * does not say how long it will take, so this is worked out from the length of the words. */
export function estimateSeconds(segments: Segment[], speed: number): number {
  return segments.reduce(
    (sum, segment) =>
      sum + segment.text.length / (LETTERS_PER_SECOND * speed) + segment.pauseMs / 1000,
    0,
  );
}
