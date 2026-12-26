import { useState } from "react";

import type { Pack, PathwayKey } from "../../api/lessons";
import { LANGUAGE_VOICE_NAMES, toSegments } from "../../audio/speech";
import { useSpeech } from "../../audio/useSpeech";
import { SelectField } from "../../components/SelectField";
import { scriptLines } from "./packText";

const SPEEDS = [
  { value: "0.75", label: "Slow" },
  { value: "0.9", label: "Normal" },
  { value: "1.1", label: "Quick" },
];

const AUDIO_ABOUT: Record<PathwayKey, string> = {
  curiosity: "A short story or puzzle that takes the idea further.",
  scaffolded: "A warm, slow walk through the idea and the worked example, step by step.",
  accessible: "A narration of the sheet that makes sense without the page, for listening along.",
};

/** One version's audio script, with play, pause and stop using the computer's own voice. */
export function AudioScript({ pack, pathway }: { pack: Pack; pathway: PathwayKey }) {
  const language = pack.meta.language;
  const [speed, setSpeed] = useState("0.9");
  const speech = useSpeech(language, Number(speed));
  const { state } = speech;
  const text = pack.tiers[pathway].audio ?? "";

  if (!text.trim()) return <p>This version has no audio script.</p>;

  const lines = scriptLines(text);
  const playing = state.playing === pathway;
  const canPlay = speech.supported && speech.voice !== null;

  return (
    <div className="audio">
      <p className="sheet-intro">{AUDIO_ABOUT[pathway]}</p>
      <div className="audio-settings">
        {!speech.supported ? (
          <p className="notice" role="note">
            This browser cannot read aloud. Use Chrome or Edge, or read the script to the class.
          </p>
        ) : speech.voice ? (
          <p className="lesson-meta">
            Voice: {speech.voice.name}. It is installed on this computer, so nothing is sent online.
          </p>
        ) : (
          <p className="notice" role="note">
            This computer has no {LANGUAGE_VOICE_NAMES[language]} voice installed. Add one in
            Windows Settings, under Time and language, then Speech, and reload the page. Meanwhile,
            read the script to the class.
          </p>
        )}
        {canPlay && (
          <SelectField
            label="Speed"
            choices={SPEEDS}
            value={speed}
            onChange={(event) => setSpeed(event.target.value)}
            disabled={playing && !state.paused}
          />
        )}
      </div>
      {state.error && (
        <p role="alert" className="form-error">
          {state.error}
        </p>
      )}
      <section className="panel audio-script" aria-label="Audio script">
        {canPlay && (
          <div className="audio-controls">
            {!playing ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => speech.play(pathway, toSegments(lines))}
              >
                Play
              </button>
            ) : state.paused ? (
              <button type="button" className="btn btn-primary" onClick={speech.resume}>
                Resume
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={speech.pause}>
                Pause
              </button>
            )}
            {playing && (
              <button type="button" className="btn btn-quiet" onClick={speech.stop}>
                Stop
              </button>
            )}
            <span role="status" className="audio-status">
              {playing ? (state.paused ? "Paused" : "Playing…") : ""}
            </span>
          </div>
        )}
        <div lang={language} className="script-text">
          {lines.map((parts, index) => (
            <p
              key={index}
              className={playing && state.line === index ? "script-line-current" : undefined}
            >
              {parts.map((part, partIndex) => (
                <span key={partIndex}>
                  {part.text}
                  {part.pause && " "}
                  {part.pause && (
                    <span
                      className={`pause-mark${part.pause === "long pause" ? " pause-long" : ""}`}
                    >
                      {part.pause}
                    </span>
                  )}{" "}
                </span>
              ))}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
