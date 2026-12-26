import { useState } from "react";

import type { Pack } from "../../api/lessons";
import { LANGUAGE_VOICE_NAMES, toSegments } from "../../audio/speech";
import { useSpeech } from "../../audio/useSpeech";
import { SelectField } from "../../components/SelectField";
import { scriptLines } from "./packText";

const SPEEDS = [
  { value: "0.75", label: "Slow" },
  { value: "0.9", label: "Normal" },
  { value: "1.1", label: "Quick" },
];

/** The two audio scripts, with play, pause and stop using the computer's own voice. */
export function AudioScripts({ pack }: { pack: Pack }) {
  const language = pack.meta.language;
  const [speed, setSpeed] = useState("0.9");
  const speech = useSpeech(language, Number(speed));
  const { state } = speech;

  const scripts = [
    {
      key: "walkthrough",
      title: "Walkthrough",
      about:
        "Slow and warm. It explains the idea without the handout, for children who find reading hard.",
      text: pack.audio.walkthrough,
    },
    {
      key: "explore",
      title: "Explore more",
      about: "A short story or puzzle that takes the idea further, for curious children.",
      text: pack.audio.explore,
    },
  ]
    .filter((script) => script.text.trim())
    .map((script) => ({ ...script, lines: scriptLines(script.text) }));

  if (scripts.length === 0) return <p>This lesson has no audio scripts.</p>;

  const languageName = LANGUAGE_VOICE_NAMES[language];
  const canPlay = speech.supported && speech.voice !== null;

  return (
    <div className="audio">
      <div className="audio-settings">
        {!speech.supported ? (
          <p className="notice" role="note">
            This browser cannot read aloud. Use Chrome or Edge, or read the scripts to the class.
          </p>
        ) : speech.voice ? (
          <p className="lesson-meta">
            Voice: {speech.voice.name}. It is installed on this computer, so nothing is sent online.
          </p>
        ) : (
          <p className="notice" role="note">
            This computer has no {languageName} voice installed. Add one in Windows Settings, under
            Time and language, then Speech, and reload the page. Meanwhile, read the script to the
            class.
          </p>
        )}
        {canPlay && (
          <SelectField
            label="Speed"
            choices={SPEEDS}
            value={speed}
            onChange={(event) => setSpeed(event.target.value)}
            disabled={state.playing !== null && !state.paused}
          />
        )}
      </div>
      {state.error && (
        <p role="alert" className="form-error">
          {state.error}
        </p>
      )}
      {scripts.map((script) => {
        const active = state.playing === script.key;
        return (
          <section
            key={script.key}
            className="panel audio-script"
            aria-labelledby={`audio-${script.key}`}
          >
            <h2 id={`audio-${script.key}`}>{script.title}</h2>
            <p className="lesson-meta">{script.about}</p>
            {canPlay && (
              <div className="audio-controls">
                {!active ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => speech.play(script.key, toSegments(script.lines))}
                  >
                    Play {script.title.toLowerCase()}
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
                {active && (
                  <button type="button" className="btn btn-quiet" onClick={speech.stop}>
                    Stop
                  </button>
                )}
                <span role="status" className="audio-status">
                  {active ? (state.paused ? "Paused" : "Playing…") : ""}
                </span>
              </div>
            )}
            <div lang={language} className="script-text">
              {script.lines.map((parts, index) => (
                <p
                  key={index}
                  className={active && state.line === index ? "script-line-current" : undefined}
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
        );
      })}
    </div>
  );
}
