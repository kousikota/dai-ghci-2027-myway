import type { CSSProperties, ReactNode } from "react";

import type { Pack, PackQuestion, PathwayKey } from "../../api/lessons";
import { PATHWAYS } from "../../api/lessons";
import { ShapeMark } from "../../components/ShapeMark";
import { PATHWAY_NAMES, handoutLabels, pictureSrc } from "./packText";
import { checkText } from "./pleaseCheck";

// The printable sheets of a pack, shown on screen as they print: the three handouts, the exit
// tickets and the teacher key.

/** One handout as the child sees it: no pathway name, only the shape at the top. */
export function Handout({ pack, pathway }: { pack: Pack; pathway: PathwayKey }) {
  const tier = pack.tiers[pathway];
  const labels = handoutLabels(pack);
  const { meta } = pack;
  return (
    <article
      className="handout"
      lang={meta.language}
      aria-label={`${PATHWAY_NAMES[pathway]} handout`}
    >
      <header className="handout-head">
        <div>
          <h2>{meta.title}</h2>
          <p>
            {meta.subject} · {labels.grade} {meta.grade}
          </p>
        </div>
        <ShapeMark shape={pack.symbols[pathway]} size={30} />
      </header>
      {tier.big_idea && (
        <section>
          <h3>{labels.big_idea}</h3>
          {tier.big_idea.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </section>
      )}
      {tier.words && (
        <section>
          <h3>{labels.words}</h3>
          <ul className="handout-words">
            {tier.words.map((word) => (
              <li key={word.word}>
                <b>{word.word}</b> {word.help}
              </li>
            ))}
          </ul>
        </section>
      )}
      {tier.picture?.svg && (
        <figure className="handout-picture">
          <img src={pictureSrc(tier.picture.svg)} alt="" />
          {tier.picture.caption && <figcaption>{tier.picture.caption}</figcaption>}
        </figure>
      )}
      {tier.example && (
        <section>
          <h3>{tier.example.title || labels.example}</h3>
          <ol>
            {tier.example.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      {tier.try_it && (
        <section>
          <h3>{labels.try_it}</h3>
          <Questions questions={tier.try_it} hintLabel={labels.hint} />
        </section>
      )}
      {tier.think && tier.think.length > 0 && (
        <section>
          <h3>{labels.think}</h3>
          {tier.think.map((prompt, index) => (
            <p key={index}>{prompt}</p>
          ))}
        </section>
      )}
    </article>
  );
}

/** A question as printed: the answer is never shown, so a student's copy (without one) works too. */
export type PrintedQuestion = Pick<PackQuestion, "q" | "hints" | "lines" | "options">;

export function Questions({
  questions,
  hintLabel = "Hint",
}: {
  questions: PrintedQuestion[];
  hintLabel?: string;
}) {
  return (
    <ol className="handout-questions">
      {questions.map((question, index) => (
        <li key={index}>
          <p>{question.q}</p>
          {question.hints?.map((hint, hintIndex) => (
            <p key={hintIndex} className="handout-hint">
              <b>{hintLabel}:</b> {hint}
            </p>
          ))}
          {question.options ? (
            <ul className="handout-options">
              {question.options.map((option) => (
                <li key={option}>{option}</li>
              ))}
            </ul>
          ) : (
            <div
              className="handout-lines"
              style={{ "--lines": question.lines ?? 1 } as CSSProperties}
            />
          )}
        </li>
      ))}
    </ol>
  );
}

/** Slips A and B, the same for every version. */
export function ExitTickets({ pack }: { pack: Pack }) {
  const labels = handoutLabels(pack);
  return (
    <div className="slip-grid">
      {(["a", "b"] as const).map((slip) => (
        <article
          key={slip}
          className="handout slip"
          lang={pack.meta.language}
          aria-label={`Exit ticket ${slip.toUpperCase()}`}
        >
          <header className="handout-head">
            <span className="slip-tag" aria-hidden="true">
              {slip.toUpperCase()}
            </span>
            <h2>{pack.meta.title}</h2>
          </header>
          <Questions questions={pack.exit_ticket[slip]} />
          <p className="slip-feel">{labels.feel} 🙂 😐 🙁</p>
        </article>
      ))}
    </div>
  );
}

/** Teacher only: which shape is which version, the answers with explanations, and the notes. */
export function TeacherKey({ pack }: { pack: Pack }) {
  const { teacher } = pack;
  const notes = [...teacher.notes, ...teacher.enrichment, ...teacher.unsure];
  return (
    <div className="teacher-key">
      <p className="sheet-intro">For you only. Children never see the version names.</p>
      <section className="panel">
        <h2>Which shape is which</h2>
        <ul className="key-shapes">
          {PATHWAYS.map((pathway) => (
            <li key={pathway}>
              <ShapeMark shape={pack.symbols[pathway]} size={22} />
              {PATHWAY_NAMES[pathway]}
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>Answers</h2>
        <div className="key-answers" lang={pack.meta.language}>
          {PATHWAYS.map((pathway) => (
            <AnswerList
              key={pathway}
              title={
                <>
                  <ShapeMark shape={pack.symbols[pathway]} size={18} /> {PATHWAY_NAMES[pathway]}
                </>
              }
              questions={pack.tiers[pathway].try_it ?? []}
            />
          ))}
          <AnswerList title="Exit ticket A" questions={pack.exit_ticket.a} />
          <AnswerList title="Exit ticket B" questions={pack.exit_ticket.b} />
        </div>
      </section>
      {notes.length > 0 && (
        <section className="panel">
          <h2>Notes</h2>
          <ul>
            {notes.map((note, index) => (
              <li key={index}>{checkText(note, pack.symbols)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function AnswerList({ title, questions }: { title: ReactNode; questions: PackQuestion[] }) {
  if (questions.length === 0) return null;
  return (
    <div>
      <h3>{title}</h3>
      <ol>
        {questions.map((question, index) => (
          <li key={index}>
            <span className="key-question">{question.q}</span>{" "}
            <b>{question.answer || "Open answer"}</b>
            {question.explanation && (
              <span className="key-explanation"> {question.explanation}</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
