import { useCallback, useEffect, useRef, useState } from "react";

import type { Language } from "../api/lessons";
import { pickVoice, speechSupported, type Segment } from "./speech";

export interface SpeechState {
  /** The script being read, or null. */
  playing: string | null;
  paused: boolean;
  /** The line being read, for highlighting. */
  line: number | null;
  error: string | null;
}

const IDLE: SpeechState = { playing: null, paused: false, line: null, error: null };

/** The computer's installed voices; the list arrives a moment after the page loads. */
function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    speechSupported() ? window.speechSynthesis.getVoices() : [],
  );
  useEffect(() => {
    if (!speechSupported()) return;
    const update = () => setVoices(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  return voices;
}

/**
 * Read scripts aloud one piece at a time, with silences for the pauses. Pause stops at once and
 * Resume starts the interrupted piece again, which works the same in every browser.
 */
export function useSpeech(language: Language, rate: number) {
  const supported = speechSupported();
  const voice = pickVoice(useVoices(), language);
  const [state, setState] = useState<SpeechState>(IDLE);

  // Each run gets a number; callbacks from a stopped run see a newer number and do nothing.
  const run = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const position = useRef<{ key: string; segments: Segment[]; index: number } | null>(null);
  // The latest speakFrom, so a piece that ends can start the next one.
  const speakNext = useRef<(index: number) => void>(() => {});

  const halt = useCallback(() => {
    run.current += 1;
    window.clearTimeout(timer.current);
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  useEffect(() => halt, [halt]);

  const speakFrom = useCallback(
    (index: number) => {
      const current = position.current;
      if (!current || !voice) return;
      const id = run.current;
      const segment = current.segments[index];
      if (!segment) {
        position.current = null;
        setState(IDLE);
        return;
      }
      current.index = index;
      setState({ playing: current.key, paused: false, line: segment.line, error: null });
      const next = () => {
        if (run.current !== id) return;
        timer.current = window.setTimeout(() => {
          if (run.current === id) speakNext.current(index + 1);
        }, segment.pauseMs);
      };
      if (!segment.text) {
        next();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(segment.text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = rate;
      utterance.onend = next;
      utterance.onerror = (event) => {
        if (run.current !== id || event.error === "interrupted" || event.error === "canceled") return;
        position.current = null;
        setState({ ...IDLE, error: "The computer's voice stopped with an error. Try again." });
      };
      window.speechSynthesis.speak(utterance);
    },
    [voice, rate],
  );

  useEffect(() => {
    speakNext.current = speakFrom;
  }, [speakFrom]);

  const play = useCallback(
    (key: string, segments: Segment[]) => {
      halt();
      position.current = { key, segments, index: 0 };
      speakFrom(0);
    },
    [halt, speakFrom],
  );

  const pause = useCallback(() => {
    halt();
    setState((previous) => ({ ...previous, paused: true }));
  }, [halt]);

  const resume = useCallback(() => {
    if (position.current) speakFrom(position.current.index);
  }, [speakFrom]);

  const stop = useCallback(() => {
    halt();
    position.current = null;
    setState(IDLE);
  }, [halt]);

  return { supported, voice, state, play, pause, resume, stop };
}
