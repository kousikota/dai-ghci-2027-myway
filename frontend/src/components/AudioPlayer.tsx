import { useState } from "react";

import { SPEEDS, estimateSeconds, type Segment } from "../audio/speech";
import type { useSpeech } from "../audio/useSpeech";

/** Seconds as minutes and seconds: 75 is "1:15". */
function clock(seconds: number) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/**
 * One row to listen with: a speed button that steps through 1x, 1.5x and 2x each time it is
 * pressed, play or pause, and a bar that shows the place in the audio and can be dragged back or
 * forward. The voice reads sentence by sentence, so the bar moves a sentence at a time, and the
 * times are worked out from the length of the words: close, not exact.
 */
export function AudioPlayer({
  speech,
  playKey,
  segments,
}: {
  speech: ReturnType<typeof useSpeech>;
  /** Names this audio among those the voice can read on the page. */
  playKey: string;
  segments: Segment[];
}) {
  const [speed, setSpeed] = useState(1);
  const { state } = speech;
  const mine = state.playing === playKey;
  const playing = mine && !state.paused;
  const place = mine && state.index !== null ? state.index : 0;
  const elapsed = clock(estimateSeconds(segments.slice(0, place), speed));
  const total = clock(estimateSeconds(segments, speed));

  function nextSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    speech.setRate(next);
  }

  function playOrPause() {
    if (playing) speech.pause();
    else if (mine) speech.resume();
    else speech.play(playKey, segments);
  }

  return (
    <div className="player" role="group" aria-label="Audio player">
      <button
        type="button"
        className="player-speed"
        aria-label={`Speed ${speed}x. Press to change.`}
        onClick={nextSpeed}
      >
        {speed}×
      </button>
      <button
        type="button"
        className="player-play"
        aria-label={playing ? "Pause" : "Play"}
        onClick={playOrPause}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor">
          {playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4l13 8-13 8z" />}
        </svg>
      </button>
      <div className="player-track">
        <input
          type="range"
          aria-label="Place in the audio"
          aria-valuetext={`${elapsed} of ${total}`}
          min={0}
          max={Math.max(1, segments.length - 1)}
          step={1}
          value={place}
          onChange={(event) => speech.seek(playKey, segments, Number(event.target.value))}
        />
        <div className="player-times">
          <span>{elapsed}</span>
          <span>{total}</span>
        </div>
      </div>
      <span role="status" className="visually-hidden">
        {playing ? "Playing…" : mine ? "Paused" : ""}
      </span>
    </div>
  );
}
