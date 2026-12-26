import type { ReactNode } from "react";

import type { Pack, PackQuestion, PathwayKey } from "../../api/lessons";
import { PATHWAYS } from "../../api/lessons";
import { ShapeMark } from "../../components/ShapeMark";
import { TabPanel, Tabs } from "../../components/Tabs";
import { PATHWAY_FOR, PATHWAY_NAMES, SHEETS, handoutLabels, pictureSrc, type SheetKey } from "./packText";

/** The printable pieces of a pack: three handouts, the exit tickets and the teacher key. */
export function Worksheets({
  pack,
  sheet,
  onSheet,
}: {
  pack: Pack;
  sheet: SheetKey;
  onSheet: (sheet: SheetKey) => void;
}) {
  const tabs = SHEETS.map((key) => ({
    key,
    label:
      key === "exit" ? (
        "Exit tickets"
      ) : key === "key" ? (
        "Teacher key"
      ) : (
        <>
          <ShapeMark shape={pack.symbols[key]} size={18} />
          {PATHWAY_NAMES[key]}
        </>
      ),
  }));
  return (
    <>
      <Tabs
        label="Worksheets"
        idBase="sheet"
        tabs={tabs}
        selected={sheet}
        onSelect={onSheet}
        className="tabs tabs-small"
      />
      <TabPanel idBase="sheet" selected={sheet}>
        {sheet === "exit" ? (
          <ExitTickets pack={pack} />
        ) : sheet === "key" ? (
          <TeacherKey pack={pack} />
        ) : (
          <>
            <p className="sheet-intro">{PATHWAY_FOR[sheet]}</p>
            <Handout pack={pack} pathway={sheet} />
          </>
        )}
      </TabPanel>
    </>
  );
}

/** One handout as the child sees it: no pathway name, only the corner shape. */
function Handout({ pack, pathway }: { pack: Pack; pathway: PathwayKey }) {
  const tier = pack.tiers[pathway];
  const labels = handoutLabels(pack);
  const { meta } = pack;
  return (
    <article className="handout" lang={meta.language} aria-label={`${PATHWAY_NAMES[pathway]} handout`}>
      <header className="handout-head">
        <h2>{meta.title}</h2>
        <p>
          {meta.subject} · {labels.grade} {meta.grade}
        </p>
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
          <Questions questions={tier.try_it} />
        </section>
      )}
      {tier.think && (
        <section>
          <h3>{labels.think}</h3>
          <p>{tier.think}</p>
        </section>
      )}
      <footer className="handout-foot">
        <ShapeMark shape={pack.symbols[pathway]} size={26} />
      </footer>
    </article>
  );
}

function Questions({ questions }: { questions: PackQuestion[] }) {
  return (
    <ol className="handout-questions">
      {questions.map((question, index) => (
        <li key={index}>
          <p>{question.q}</p>
          {question.options ? (
            <ul className="handout-options">
              {question.options.map((option) => (
                <li key={option}>{option}</li>
              ))}
            </ul>
          ) : (
            <div className="handout-lines" style={{ height: `${(question.lines ?? 1) * 1.8}rem` }} />
          )}
        </li>
      ))}
    </ol>
  );
}

function ExitTickets({ pack }: { pack: Pack }) {
  const labels = handoutLabels(pack);
  return (
    <>
      <p className="sheet-intro">
        Slip A is answered before the handout and slip B after it. Every pathway gets the same
        slips; each printed copy carries its handout's corner shape.
      </p>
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
    </>
  );
}

/** Teacher only: which shape is which pathway, the answers and the notes. */
function TeacherKey({ pack }: { pack: Pack }) {
  const { teacher } = pack;
  return (
    <div className="teacher-key">
      <p className="sheet-intro">For you only. Children never see the pathway names.</p>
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
      {(teacher.notes.length > 0 || teacher.enrichment.length > 0 || teacher.unsure.length > 0) && (
        <section className="panel">
          <h2>Notes</h2>
          <ul>
            {[...teacher.notes, ...teacher.enrichment, ...teacher.unsure].map((note, index) => (
              <li key={index}>{note}</li>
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
          </li>
        ))}
      </ol>
    </div>
  );
}
