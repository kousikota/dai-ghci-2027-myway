import { useSearchParams } from "react-router-dom";

import type { LessonDetail, Pack, ValidationReport } from "../../api/lessons";
import { PATHWAYS, useGenerateLesson } from "../../api/lessons";
import { ShapeMark } from "../../components/ShapeMark";
import { TabPanel, Tabs } from "../../components/Tabs";
import { PATHWAY_FOR, PATHWAY_NAMES, SHEETS, scriptLines, type SheetKey } from "./packText";
import { Worksheets } from "./Worksheets";

type View = "summary" | "worksheets" | "audio";
const VIEWS: { key: View; label: string }[] = [
  { key: "summary", label: "Summary" },
  { key: "worksheets", label: "Worksheets" },
  { key: "audio", label: "Audio" },
];

/** The lesson's content in three views. The view and handout are kept in the address. */
export function LessonContent({ lesson }: { lesson: LessonDetail }) {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((item) => item.key === params.get("view"))?.key ?? "summary";
  const sheet = SHEETS.find((item) => item === params.get("sheet")) ?? "curiosity";

  if (!lesson.pack) return <NotMadeYet lessonId={lesson.id} />;
  const pack = lesson.pack;

  function show(next: { view: View; sheet?: SheetKey }) {
    const search = new URLSearchParams({ view: next.view });
    if (next.view === "worksheets") search.set("sheet", next.sheet ?? sheet);
    setParams(search, { replace: true });
  }

  return (
    <>
      {lesson.generated_by === "fake" && (
        <div className="notice" role="note">
          <strong>This chapter has no prepared content yet.</strong> What you see is a rough
          placeholder made straight from the book text. For the demo, choose a chapter marked
          “(ready)”.
        </div>
      )}
      <Tabs
        label="Lesson content"
        idBase="lesson"
        tabs={VIEWS}
        selected={view}
        onSelect={(key) => show({ view: key })}
      />
      <TabPanel idBase="lesson" selected={view} className="lesson-panel">
        {view === "summary" && (
          <Summary pack={pack} report={lesson.report} onOpen={(key) => show({ view: "worksheets", sheet: key })} />
        )}
        {view === "worksheets" && (
          <Worksheets pack={pack} sheet={sheet} onSheet={(key) => show({ view: "worksheets", sheet: key })} />
        )}
        {view === "audio" && <Audio pack={pack} />}
      </TabPanel>
    </>
  );
}

function NotMadeYet({ lessonId }: { lessonId: number }) {
  const generate = useGenerateLesson(lessonId);
  return (
    <div className="panel">
      <h2>The content is not made yet</h2>
      <p>Make the summary, worksheets and audio for this lesson.</p>
      <button
        type="button"
        className="btn btn-primary"
        disabled={generate.isPending}
        onClick={() => generate.mutate()}
      >
        Make the content
      </button>
      {generate.isPending && <p role="status">Making your lesson…</p>}
      {generate.isError && (
        <p role="alert" className="form-error">
          {generate.error.message}
        </p>
      )}
    </div>
  );
}

function Summary({
  pack,
  report,
  onOpen,
}: {
  pack: Pack;
  report: ValidationReport | null;
  onOpen: (sheet: SheetKey) => void;
}) {
  // The middle pathway carries the lesson's idea in plain words.
  const bigIdea = pack.tiers.scaffolded.big_idea ?? pack.tiers.curiosity.big_idea ?? [];
  const words = new Map<string, { word: string; help: string }>();
  for (const pathway of ["scaffolded", "curiosity", "accessible"] as const) {
    for (const word of pack.tiers[pathway].words ?? []) {
      const key = word.word.toLowerCase();
      if (!words.has(key)) words.set(key, word);
    }
  }
  const checks = report?.please_check ?? [];

  return (
    <div className="summary">
      {checks.length > 0 && (
        <section className="panel please-check" aria-labelledby="please-check-title">
          <h2 id="please-check-title">Please check before using</h2>
          <ul>
            {checks.map((item, index) => (
              <li key={index}>{item.message}</li>
            ))}
          </ul>
        </section>
      )}
      {pack.teacher.source_summary && (
        <section>
          <h2>What this lesson covers</h2>
          <p>{pack.teacher.source_summary}</p>
        </section>
      )}
      {bigIdea.length > 0 && (
        <section>
          <h2>The big idea</h2>
          <div lang={pack.meta.language}>
            {bigIdea.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </section>
      )}
      {words.size > 0 && (
        <section>
          <h2>Key words</h2>
          <dl className="summary-words" lang={pack.meta.language}>
            {[...words.values()].map(({ word, help }) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{help}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section>
        <h2>The three worksheets</h2>
        <p>They look alike. Children tell them apart only by the small shape in the corner.</p>
        <ul className="pathway-cards">
          {PATHWAYS.map((pathway) => {
            const tier = pack.tiers[pathway];
            const count = tier.try_it?.length ?? 0;
            return (
              <li key={pathway} className="panel pathway-card">
                <h3>
                  <ShapeMark shape={pack.symbols[pathway]} size={22} />
                  {PATHWAY_NAMES[pathway]}
                </h3>
                <p>{PATHWAY_FOR[pathway]}</p>
                <p className="lesson-meta">
                  {count} practice {count === 1 ? "question" : "questions"}
                  {tier.think ? " and a question to think about" : ""}
                </p>
                <button type="button" className="btn btn-quiet" onClick={() => onOpen(pathway)}>
                  See the worksheet
                </button>
              </li>
            );
          })}
        </ul>
        <p>
          Also ready: <button type="button" className="link-button" onClick={() => onOpen("exit")}>two exit tickets</button>{" "}
          (before and after) and the{" "}
          <button type="button" className="link-button" onClick={() => onOpen("key")}>teacher key</button> with
          the answers.
        </p>
      </section>
    </div>
  );
}

function Audio({ pack }: { pack: Pack }) {
  const scripts = [
    {
      key: "walkthrough",
      title: "Walkthrough",
      about: "Slow and warm. It explains the idea without the handout, for children who find reading hard.",
      text: pack.audio.walkthrough,
    },
    {
      key: "explore",
      title: "Explore more",
      about: "A short story or puzzle that takes the idea further, for curious children.",
      text: pack.audio.explore,
    },
  ].filter((script) => script.text.trim());

  if (scripts.length === 0) return <p>This lesson has no audio scripts.</p>;
  return (
    <div className="audio">
      <p className="sheet-intro">
        The scripts to read aloud or play. Playing them with the browser’s voice comes in the next
        step.
      </p>
      {scripts.map((script) => (
        <section key={script.key} className="panel audio-script" aria-labelledby={`audio-${script.key}`}>
          <h2 id={`audio-${script.key}`}>{script.title}</h2>
          <p className="lesson-meta">{script.about}</p>
          <div lang={pack.meta.language} className="script-text">
            {scriptLines(script.text).map((parts, index) => (
              <p key={index}>
                {parts.map((part, partIndex) => (
                  <span key={partIndex}>
                    {part.text}{part.pause && " "}
                    {part.pause && (
                      <span className={`pause-mark${part.pause === "long pause" ? " pause-long" : ""}`}>
                        {part.pause}
                      </span>
                    )}{" "}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
