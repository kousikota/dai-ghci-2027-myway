import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";

import type {
  CheckItem,
  LessonDetail,
  Pack,
  PathwayKey,
  ValidationReport,
} from "../../api/lessons";
import { PATHWAYS, useGenerateLesson } from "../../api/lessons";
import { PrinterIcon } from "../../components/icons";
import { ShapeMark } from "../../components/ShapeMark";
import { TabPanel, Tabs } from "../../components/Tabs";
import { AudioScript } from "./AudioScripts";
import {
  PATHWAY_CODES,
  PATHWAY_FOR,
  PATHWAY_NAMES,
  SHEETS,
  handoutLabels,
  type SheetKey,
} from "./packText";
import { PhotoDraft } from "./PhotoDraft";
import { CHECK_KINDS, CHECK_ORDER, checkParts, checkText, checkVersions } from "./pleaseCheck";
import { PrintSheets } from "./PrintSheets";
import { ExitTickets, Handout, TeacherKey } from "./Worksheets";

type View = "summary" | "worksheet" | "audio";
const VIEWS: { key: View; label: string }[] = [
  { key: "summary", label: "Summary" },
  { key: "worksheet", label: "Worksheet" },
  { key: "audio", label: "Audio" },
];

function isPathway(key: SheetKey | null): key is PathwayKey {
  return key !== null && (PATHWAYS as string[]).includes(key);
}

/**
 * The lesson's content. First the teacher picks a version (or the exit tickets, or the teacher
 * key); each version then has its own summary, worksheet and audio. The choice is kept in the
 * address, so the back button and a shared link return to it.
 */
export function LessonContent({ lesson }: { lesson: LessonDetail }) {
  const [params, setParams] = useSearchParams();
  const version = SHEETS.find((item) => item === params.get("version")) ?? null;
  const view = VIEWS.find((item) => item.key === params.get("view"))?.key ?? "summary";
  const [printing, setPrinting] = useState<SheetKey[] | null>(null);
  const donePrinting = useCallback(() => setPrinting(null), [setPrinting]);

  if (!lesson.pack) {
    return lesson.source === "image" ? (
      <PhotoDraft lesson={lesson} />
    ) : (
      <NotMadeYet lessonId={lesson.id} />
    );
  }
  const pack = lesson.pack;

  function show(next: SheetKey, nextView: View = "summary") {
    const search = new URLSearchParams({ version: next });
    if (isPathway(next)) search.set("view", nextView);
    setParams(search, { replace: true });
  }

  const versionTabs = SHEETS.map((key) => ({
    key,
    label: isPathway(key) ? (
      <>
        <span className="version-name">
          <ShapeMark shape={pack.symbols[key]} size={20} />
          {PATHWAY_NAMES[key]} <span className="version-code">{PATHWAY_CODES[key]}</span>
        </span>
        <span className="version-for">{PATHWAY_FOR[key]}</span>
      </>
    ) : key === "exit" ? (
      <>
        <span className="version-name">Exit tickets</span>
        <span className="version-for">The same two slips for every version.</span>
      </>
    ) : (
      <>
        <span className="version-name">Teacher key</span>
        <span className="version-for">Answers with explanations, for you only.</span>
      </>
    ),
  }));

  return (
    <>
      {lesson.generated_by === "fake" && (
        <div className="notice" role="note">
          <strong>This chapter has no prepared content yet.</strong> What you see is a rough
          placeholder made straight from the book text. For the demo, choose a chapter marked
          “(ready)”.
        </div>
      )}
      <LessonOverview
        pack={pack}
        report={lesson.report}
        version={isPathway(version) ? version : null}
      />
      <div className="section-title-row versions-title">
        <h2>Choose a version</h2>
        <button type="button" className="btn btn-quiet" onClick={() => setPrinting(SHEETS)}>
          <PrinterIcon size={20} />
          Print everything
        </button>
      </div>
      <Tabs
        label="Versions"
        idBase="version"
        tabs={versionTabs}
        selected={version}
        onSelect={(key) => show(key)}
        className="tabs version-tabs"
      />
      {version === null ? (
        <p className="sheet-intro">
          Each version has its own summary, worksheet and audio. Choose one to see it.
        </p>
      ) : (
        <TabPanel
          idBase="version"
          selected={version}
          className={`lesson-panel version-panel version-panel-${version}`}
        >
          {isPathway(version) ? (
            <VersionContent
              pack={pack}
              pathway={version}
              view={view}
              onView={(next) => show(version, next)}
              onPrint={() => setPrinting([version])}
            />
          ) : version === "exit" ? (
            <>
              <PrintBar
                onPrint={() => setPrinting(["exit"])}
                hint="Prints one page per version, with slips A and B to cut apart."
              />
              <p className="sheet-intro">
                Slip A is answered before the handout and slip B after it. Every version gets the
                same slips; each printed copy carries its handout’s shape at the top.
              </p>
              <ExitTickets pack={pack} />
            </>
          ) : (
            <>
              <PrintBar onPrint={() => setPrinting(["key"])} />
              <TeacherKey pack={pack} />
            </>
          )}
        </TabPanel>
      )}
      {printing && <PrintSheets pack={pack} sheets={printing} onDone={donePrinting} />}
    </>
  );
}

/**
 * What the whole lesson covers, and the teacher's list of things to check before using it. The
 * list is for the whole lesson, in three short groups. Problems are open to start with; what
 * goes beyond the textbook is one click away, so the box stays small.
 */
function LessonOverview({
  pack,
  report,
  version,
}: {
  pack: Pack;
  report: ValidationReport | null;
  version: PathwayKey | null;
}) {
  const checks = report?.please_check ?? [];
  return (
    <>
      {checks.length > 0 && (
        <section className="panel please-check" aria-labelledby="please-check-title">
          <h2 id="please-check-title">Please check before using</h2>
          <p className="please-check-about">For the whole lesson. Read once before you share.</p>
          {CHECK_ORDER.map((kind) => (
            <CheckGroup
              key={kind}
              kind={kind}
              items={checks.filter((item) => item.kind === kind)}
              version={version}
              symbols={pack.symbols}
            />
          ))}
        </section>
      )}
      {pack.teacher.source_summary && (
        <section className="lesson-covers">
          <h2>What this lesson covers</h2>
          <p>{pack.teacher.source_summary}</p>
        </section>
      )}
    </>
  );
}

/** One kind of item. Those about the chosen version come first and are marked. */
function CheckGroup({
  kind,
  items,
  version,
  symbols,
}: {
  kind: CheckItem["kind"];
  items: CheckItem[];
  version: PathwayKey | null;
  symbols: Pack["symbols"];
}) {
  if (items.length === 0) return null;
  const about = (item: CheckItem) =>
    version !== null && checkVersions(item.message, symbols).includes(version);
  const ordered = [...items.filter(about), ...items.filter((item) => !about(item))];
  return (
    <details className="check-group" open={kind !== "enrichment"}>
      <summary>
        {CHECK_KINDS[kind]} <span className="check-count">({items.length})</span>
      </summary>
      <ul>
        {ordered.map((item, index) => {
          const { lead, rest } = checkParts(checkText(item.message, symbols));
          return (
            <li key={index}>
              {about(item) && <span className="check-mine">This version</span>}
              {lead && <strong>{lead}: </strong>}
              {rest}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function VersionContent({
  pack,
  pathway,
  view,
  onView,
  onPrint,
}: {
  pack: Pack;
  pathway: PathwayKey;
  view: View;
  onView: (view: View) => void;
  onPrint: () => void;
}) {
  return (
    <>
      <Tabs
        label={`${PATHWAY_NAMES[pathway]} parts`}
        idBase="view"
        tabs={VIEWS}
        selected={view}
        onSelect={onView}
        className="tabs tabs-small"
      />
      <TabPanel idBase="view" selected={view}>
        {view === "summary" && <VersionSummary pack={pack} pathway={pathway} onView={onView} />}
        {view === "worksheet" && (
          <>
            <PrintBar onPrint={onPrint} />
            <Handout pack={pack} pathway={pathway} />
          </>
        )}
        {view === "audio" && <AudioScript pack={pack} pathway={pathway} />}
      </TabPanel>
    </>
  );
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** One version in short: its summary, its key words and what is on its worksheet. */
function VersionSummary({
  pack,
  pathway,
  onView,
}: {
  pack: Pack;
  pathway: PathwayKey;
  onView: (view: View) => void;
}) {
  const tier = pack.tiers[pathway];
  const labels = handoutLabels(pack);
  const questions = tier.try_it ?? [];
  const hinted = questions.some((question) => (question.hints ?? []).length > 0);
  const onSheet: string[] = [];
  if (tier.example) {
    onSheet.push(`${labels.example}: ${count(tier.example.steps.length, "step", "steps")}`);
  }
  if (questions.length > 0) {
    const withHints = hinted ? ", with hints" : "";
    onSheet.push(
      `${labels.try_it}: ${count(questions.length, "question", "questions")}${withHints}`,
    );
  }
  if (tier.think && tier.think.length > 0) {
    onSheet.push(`${labels.think}: ${count(tier.think.length, "question", "questions")}`);
  }

  return (
    <div className="summary">
      <section>
        <h2>In short</h2>
        <div lang={pack.meta.language}>
          {(tier.summary ?? tier.big_idea ?? []).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </section>
      {tier.words && tier.words.length > 0 && (
        <section>
          <h2>Key words</h2>
          <dl className="summary-words" lang={pack.meta.language}>
            {tier.words.map(({ word, help }) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{help}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section>
        <h2>On the worksheet</h2>
        <ul lang={pack.meta.language}>
          {onSheet.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className="summary-actions">
          <button type="button" className="btn btn-quiet" onClick={() => onView("worksheet")}>
            See the worksheet
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => onView("audio")}>
            Listen to the audio
          </button>
        </div>
      </section>
    </div>
  );
}

function PrintBar({ onPrint, hint }: { onPrint: () => void; hint?: string }) {
  return (
    <div className="print-bar">
      <button type="button" className="btn btn-primary" onClick={onPrint}>
        <PrinterIcon size={20} />
        Print or save as PDF
      </button>
      <p className="field-hint">
        {hint ?? "Opens the print window: choose a printer, or “Save as PDF” to get a file."}
      </p>
    </div>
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
