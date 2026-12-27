import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import {
  VERSION_KEYS,
  useAnswerSlip,
  useTopic,
  type Slip,
  type StudentPathway,
  type StudentQuestion,
  type Topic,
  type VersionKey,
} from "../../api/student";
import { LANGUAGE_VOICE_NAMES, toSegments } from "../../audio/speech";
import { useSpeech } from "../../audio/useSpeech";
import { ArrowLeftIcon, PrinterIcon } from "../../components/icons";
import { labelsFor, pictureSrc, scriptLines } from "../teacher/packText";
import { decodeImages, fitPages } from "../teacher/printFit";
import { Questions } from "../teacher/Worksheets";
import { StudentShell } from "./StudentHome";

/** What each version is like, in words for a child. Named by the activity, never by the child. */
const VERSION_ABOUT: Record<VersionKey, string> = {
  explore: "Big questions and a challenge, to take the idea further.",
  step_by_step: "Small steps with pictures, and a worked example to follow before you try.",
  read_and_listen: "Short lines and a friendly voice that reads along with you.",
};

const SLIP_TITLES: Record<Slip, { title: string; when: string }> = {
  a: { title: "Before you start", when: "Answer these after reading your textbook page." },
  b: { title: "When you finish", when: "Answer these after one of the trails." },
};

function isVersion(value: string | undefined): value is VersionKey {
  return VERSION_KEYS.includes(value as VersionKey);
}

function isSlip(value: string | undefined): value is Slip {
  return value === "a" || value === "b";
}

/** Loads the topic named in the address, then shows the page for it. */
function WithTopic({ children }: { children: (topic: Topic) => ReactNode }) {
  const { topicId } = useParams();
  const id = Number(topicId);
  if (!Number.isInteger(id) || id < 1) return <TopicNotFound />;
  return <LoadTopic id={id}>{children}</LoadTopic>;
}

function LoadTopic({ id, children }: { id: number; children: (topic: Topic) => ReactNode }) {
  const topic = useTopic(id);
  if (topic.isPending) {
    return (
      <p role="status" className="page">
        Loading the lesson…
      </p>
    );
  }
  if (topic.isError) {
    if (topic.error instanceof ApiError && topic.error.status === 404) return <TopicNotFound />;
    return (
      <section className="page">
        <BackLink to="/student">My trail</BackLink>
        <p role="alert" className="form-error">
          {topic.error.message}
        </p>
      </section>
    );
  }
  return <>{children(topic.data)}</>;
}

function TopicNotFound() {
  return (
    <section className="page">
      <BackLink to="/student">My trail</BackLink>
      <div className="panel">
        <h1>This lesson is not on your trail</h1>
        <p>Your teacher may not have shared it with your class yet.</p>
      </div>
    </section>
  );
}

function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="back-link">
      <ArrowLeftIcon size={20} />
      {children}
    </Link>
  );
}

function TopicSign({ topic, children }: { topic: Topic; children?: ReactNode }) {
  return (
    <header className="topic-sign">
      <p className="topic-sign-meta">
        {topic.subject_name} · Class {topic.grade}
      </p>
      <h1 lang={topic.language}>{topic.title}</h1>
      {children}
    </header>
  );
}

// --- the topic: three trails and the exit ticket ------------------------------------------

export function TopicPage() {
  return (
    <StudentShell>
      {() => <WithTopic>{(topic) => <TopicOverview topic={topic} />}</WithTopic>}
    </StudentShell>
  );
}

function TopicOverview({ topic }: { topic: Topic }) {
  return (
    <section className="page">
      <BackLink to="/student">My trail</BackLink>
      <TopicSign topic={topic}>
        <p>Pick the trail you like best. You can walk all three.</p>
      </TopicSign>

      <ul className="trail-cards">
        {topic.versions.map((version) => (
          <li key={version.key} className={`trail-card version-${version.key}`}>
            <h2>{version.name}</h2>
            <p>{VERSION_ABOUT[version.key]}</p>
            <Link
              className="btn trail-card-open"
              to={`/student/topics/${topic.id}/trails/${version.key}`}
              aria-label={`Open ${version.name}`}
            >
              Open
            </Link>
          </li>
        ))}
      </ul>

      <section className="exit-bar" aria-labelledby="exit-title">
        <div>
          <h2 id="exit-title">Exit ticket</h2>
          <p>Two quick questions before you start, and two when you finish. It is not a test.</p>
        </div>
        <ul className="exit-slips">
          {(["a", "b"] as Slip[]).map((slip) => {
            const done = topic.answered.includes(slip);
            return (
              <li key={slip}>
                {done ? (
                  <span className="exit-slip exit-slip-done">
                    ✓ {SLIP_TITLES[slip].title}: done
                  </span>
                ) : (
                  <Link className="btn exit-slip" to={`/student/topics/${topic.id}/exit/${slip}`}>
                    {SLIP_TITLES[slip].title}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </section>
  );
}

// --- one trail: read, listen, print ---------------------------------------------------------

export function TrailPage() {
  const { version } = useParams();
  return (
    <StudentShell>
      {() => (
        <WithTopic>
          {(topic) => {
            const found = isVersion(version) && topic.versions.find((v) => v.key === version);
            return found ? <Trail topic={topic} versionKey={found.key} /> : <TopicNotFound />;
          }}
        </WithTopic>
      )}
    </StudentShell>
  );
}

function Trail({ topic, versionKey }: { topic: Topic; versionKey: VersionKey }) {
  const version = topic.versions.find((v) => v.key === versionKey)!;
  const [printing, setPrinting] = useState(false);
  const content = version.content;

  return (
    <section className={`page trail-page version-${version.key}`}>
      <BackLink to={`/student/topics/${topic.id}`}>All trails for this lesson</BackLink>
      <TopicSign topic={topic}>
        <p className="trail-name">{version.name}</p>
      </TopicSign>

      {content.audio && <ReadAloud script={content.audio} topic={topic} />}

      {content.summary && content.summary.length > 0 && (
        <section className="panel trail-summary" aria-labelledby="summary-title">
          <h2 id="summary-title">In short</h2>
          <div lang={topic.language}>
            {content.summary.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </section>
      )}

      <StudentHandout topic={topic} content={content} name={version.name} />

      <div className="print-bar">
        <button type="button" className="btn btn-primary" onClick={() => setPrinting(true)}>
          <PrinterIcon size={20} />
          Print or save as PDF
        </button>
        <p className="field-hint">Choose a printer, or “Save as PDF” to keep it on this device.</p>
      </div>
      {printing && (
        <StudentPrint
          topic={topic}
          content={content}
          name={version.name}
          onDone={() => setPrinting(false)}
        />
      )}
    </section>
  );
}

function StudentHandout({
  topic,
  content,
  name,
}: {
  topic: Topic;
  content: StudentPathway;
  name: string;
}) {
  const labels = labelsFor(topic.language);
  return (
    <article className="handout" lang={topic.language} aria-label={`${name}: worksheet`}>
      <header className="handout-head">
        <div>
          <h2>{topic.title}</h2>
          <p>
            {topic.subject_name} · {labels.grade} {topic.grade}
          </p>
        </div>
      </header>
      {content.big_idea && (
        <section>
          <h3>{labels.big_idea}</h3>
          {content.big_idea.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>
      )}
      {content.words && (
        <section>
          <h3>{labels.words}</h3>
          <ul className="handout-words">
            {content.words.map((word) => (
              <li key={word.word}>
                <b>{word.word}</b> {word.help}
              </li>
            ))}
          </ul>
        </section>
      )}
      {content.picture?.svg && (
        <figure className="handout-picture">
          <img src={pictureSrc(content.picture.svg)} alt="" />
          {content.picture.caption && <figcaption>{content.picture.caption}</figcaption>}
        </figure>
      )}
      {content.example && (
        <section>
          <h3>{content.example.title || labels.example}</h3>
          <ol>
            {content.example.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      {content.try_it && (
        <section>
          <h3>{labels.try_it}</h3>
          <Questions questions={content.try_it} hintLabel={labels.hint} />
        </section>
      )}
      {content.think && content.think.length > 0 && (
        <section>
          <h3>{labels.think}</h3>
          {content.think.map((prompt, index) => (
            <p key={index}>{prompt}</p>
          ))}
        </section>
      )}
    </article>
  );
}

/** The trail's worksheet on an A4 page, then the browser's print window. */
function StudentPrint({
  topic,
  content,
  name,
  onDone,
}: {
  topic: Topic;
  content: StudentPathway;
  name: string;
  onDone: () => void;
}) {
  useEffect(() => {
    const title = document.title;
    document.title = `${topic.title} - ${name}`;
    window.addEventListener("afterprint", onDone);
    let cancelled = false;
    void (async () => {
      await document.fonts?.ready;
      await decodeImages();
      if (cancelled) return;
      fitPages();
      window.print();
    })();
    return () => {
      cancelled = true;
      document.title = title;
      window.removeEventListener("afterprint", onDone);
    };
  }, [topic.title, name, onDone]);

  return createPortal(
    <div className="print-root" aria-hidden="true">
      <div className="print-page">
        <StudentHandout topic={topic} content={content} name={name} />
      </div>
    </div>,
    document.body,
  );
}

/** The trail's audio, read by this device's own voice: nothing is sent online. */
function ReadAloud({ script, topic }: { script: string; topic: Topic }) {
  const speech = useSpeech(topic.language, 0.9);
  const { state } = speech;
  const lines = scriptLines(script);
  const playing = state.playing === "trail";
  const canPlay = speech.supported && speech.voice !== null;

  return (
    <section className="panel read-aloud" aria-labelledby="listen-title">
      <h2 id="listen-title">Listen</h2>
      {canPlay ? (
        <div className="audio-controls">
          {!playing ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => speech.play("trail", toSegments(lines))}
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
      ) : (
        <p className="notice" role="note">
          This device cannot read aloud in {LANGUAGE_VOICE_NAMES[topic.language]} yet. Read the
          words below, or ask a grown-up to read them with you.
        </p>
      )}
      {state.error && (
        <p role="alert" className="form-error">
          {state.error}
        </p>
      )}
      <details className="read-aloud-words">
        <summary>Show the words</summary>
        <div lang={topic.language} className="script-text">
          {lines.map((parts, index) => (
            <p
              key={index}
              className={playing && state.line === index ? "script-line-current" : undefined}
            >
              {parts.map((part) => part.text).join(" ")}
            </p>
          ))}
        </div>
      </details>
    </section>
  );
}

// --- the exit ticket ------------------------------------------------------------------------

export function ExitTicketPage() {
  const { slip } = useParams();
  return (
    <StudentShell>
      {() => (
        <WithTopic>
          {(topic) => (isSlip(slip) ? <ExitTicket topic={topic} slip={slip} /> : <TopicNotFound />)}
        </WithTopic>
      )}
    </StudentShell>
  );
}

function ExitTicket({ topic, slip }: { topic: Topic; slip: Slip }) {
  const questions = topic.exit_ticket[slip];
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [problem, setProblem] = useState("");
  const send = useAnswerSlip(topic.id, slip);
  const back = `/student/topics/${topic.id}`;
  const already = topic.answered.includes(slip) && !send.isSuccess;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (answers.some((answer) => !answer.trim())) {
      setProblem("Answer every question first. Any answer is fine: it is not a test.");
      return;
    }
    setProblem("");
    send.mutate(answers);
  }

  function answer(index: number, value: string) {
    setAnswers((current) => current.map((old, i) => (i === index ? value : old)));
  }

  return (
    <section className="page page-narrow">
      <BackLink to={back}>Back to the lesson</BackLink>
      <TopicSign topic={topic}>
        <p className="trail-name">Exit ticket: {SLIP_TITLES[slip].title.toLowerCase()}</p>
      </TopicSign>

      {send.isSuccess ? (
        <div className="panel panel-playful exit-thanks" role="status">
          <h2>Thank you!</h2>
          <p>Your answers are with your teacher.</p>
          <Link className="btn btn-primary" to={back}>
            Back to the lesson
          </Link>
        </div>
      ) : already ? (
        <div className="panel">
          <h2>You have answered these already</h2>
          <p>Well done! Your teacher has your answers.</p>
          <Link className="btn btn-primary" to={back}>
            Back to the lesson
          </Link>
        </div>
      ) : (
        <form className="panel exit-form" onSubmit={submit} noValidate>
          <p>{SLIP_TITLES[slip].when} It is not a test.</p>
          {questions.map((question, index) => (
            <ExitQuestion
              key={index}
              number={index + 1}
              question={question}
              language={topic.language}
              value={answers[index] ?? ""}
              onChange={(value) => answer(index, value)}
            />
          ))}
          {problem && (
            <p role="alert" className="form-error">
              {problem}
            </p>
          )}
          {send.isError && (
            <p role="alert" className="form-error">
              {send.error.message}
            </p>
          )}
          {send.isPending && <p role="status">Sending…</p>}
          <button type="submit" className="btn btn-primary" disabled={send.isPending}>
            Send my answers
          </button>
        </form>
      )}
    </section>
  );
}

function ExitQuestion({
  number,
  question,
  language,
  value,
  onChange,
}: {
  number: number;
  question: StudentQuestion;
  language: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `exit-question-${number}`;
  if (question.options && question.options.length > 0) {
    return (
      <fieldset className="exit-question">
        <legend lang={language}>
          {number}. {question.q}
        </legend>
        <div className="exit-options">
          {question.options.map((option) => (
            <label key={option} className="exit-option" lang={language}>
              <input
                type="radio"
                name={id}
                value={option}
                checked={value === option}
                onChange={() => onChange(option)}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div className="exit-question field">
      <label htmlFor={id} lang={language}>
        {number}. {question.q}
      </label>
      <input
        id={id}
        type="text"
        maxLength={300}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
