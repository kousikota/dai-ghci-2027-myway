import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  usePublishLesson,
  useUnshareLesson,
  type LessonDetail,
  type Publication,
} from "../../api/lessons";
import { useMyClasses, type ClassSummary } from "../../api/teacher";
import { formatDate } from "./format";

/** A class of the lesson's class number and board: ticked to start with. */
function suits(lesson: LessonDetail, schoolClass: ClassSummary) {
  return schoolClass.grade === lesson.grade && schoolClass.board === lesson.board;
}

/**
 * Give the lesson to the teacher's classes. Publishing is the teacher's approval: after it the
 * students of those classes see the lesson, and its content cannot be changed while it is shared.
 * Only the sections of the lesson's own class number are offered (a Class 5 lesson: 5A, 5B...),
 * and those on the lesson's board are ticked to start with. Sharing can be stopped per class; the
 * students' answers are kept.
 */
export function PublishPanel({ lesson }: { lesson: LessonDetail }) {
  const classes = useMyClasses();
  const publish = usePublishLesson(lesson.id);
  const [picked, setPicked] = useState<Set<number> | null>(null);
  const [problem, setProblem] = useState("");
  const [stopped, setStopped] = useState("");

  const publishedIds = new Set(lesson.published_to.map((p) => p.class_id));
  const sections = (classes.data ?? []).filter((c) => c.grade === lesson.grade);
  const open = sections.filter((c) => !publishedIds.has(c.id));
  const published = lesson.published_to.length > 0;
  // At first the classes the lesson is for are ticked; once it is shared, nothing more is.
  const chosen =
    picked ?? new Set(published ? [] : open.filter((c) => suits(lesson, c)).map((c) => c.id));

  function toggle(id: number) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const ids = open.filter((c) => chosen.has(c.id)).map((c) => c.id);
    if (ids.length === 0) {
      setProblem("Choose at least one class.");
      return;
    }
    setProblem("");
    setStopped("");
    publish.mutate(ids, { onSuccess: () => setPicked(null) });
  }

  return (
    <section className="panel publish-panel" aria-labelledby="publish-title">
      <h2 id="publish-title">
        {published ? "Shared with your classes" : "Share with your classes"}
      </h2>
      {published ? (
        <ul className="published-list">
          {lesson.published_to.map((p) => (
            <SharedClass
              key={p.class_id}
              lessonId={lesson.id}
              publication={p}
              onStopped={() => setStopped(`Class ${p.label} no longer sees this lesson.`)}
            />
          ))}
        </ul>
      ) : (
        <p>
          When you publish, the students in these classes can open the lesson: each child chooses
          the version that suits them. While it is shared the lesson cannot be changed, and you can
          stop sharing it at any time.
        </p>
      )}
      {stopped && (
        <p role="status" className="publish-stopped">
          {stopped} Their answers are kept.
        </p>
      )}

      {classes.isPending && <p role="status">Loading your classes…</p>}
      {classes.isError && (
        <p role="alert" className="form-error">
          {classes.error.message}
        </p>
      )}
      {classes.data && classes.data.length === 0 && (
        <p>You have no classes yet, so there is no one to publish to.</p>
      )}
      {classes.data && classes.data.length > 0 && sections.length === 0 && (
        <p className="publish-none">
          This lesson is for Class {lesson.grade}. You have no Class {lesson.grade} class, so there
          is no one to share it with.
        </p>
      )}

      {open.length > 0 && (
        <form onSubmit={submit} noValidate>
          <fieldset className="publish-classes">
            <legend>{published ? "Also publish to" : "Publish to"}</legend>
            {open.map((c) => (
              <label key={c.id} className="publish-class">
                <input type="checkbox" checked={chosen.has(c.id)} onChange={() => toggle(c.id)} />
                <span>
                  Class {c.label} <span className="publish-class-note">({c.board})</span>
                  {!suits(lesson, c) && (
                    <span className="publish-class-note">
                      {" "}
                      · this lesson follows the {lesson.board} book
                    </span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          {problem && (
            <p role="alert" className="form-error">
              {problem}
            </p>
          )}
          {publish.isError && (
            <p role="alert" className="form-error">
              {publish.error.message}
            </p>
          )}
          {publish.isPending && <p role="status">Publishing…</p>}
          <button type="submit" className="btn btn-primary" disabled={publish.isPending}>
            Publish
          </button>
        </form>
      )}
    </section>
  );
}

/**
 * One class the lesson is shared with, and its "Stop sharing" button. Stopping asks first,
 * because the children of that class lose the lesson from their trail.
 */
function SharedClass({
  lessonId,
  publication,
  onStopped,
}: {
  lessonId: number;
  publication: Publication;
  onStopped: () => void;
}) {
  const unshare = useUnshareLesson(lessonId);
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const label = publication.label;

  useEffect(() => {
    if (asking) question.current?.focus();
  }, [asking]);

  return (
    <li className="shared-class">
      <span>
        <strong>Class {label}</strong> since {formatDate(publication.published_at)}
      </span>
      {!asking ? (
        <button
          type="button"
          className="btn btn-quiet"
          aria-label={`Stop sharing with class ${label}`}
          onClick={() => setAsking(true)}
        >
          Stop sharing
        </button>
      ) : (
        <div className="stop-sharing">
          <p ref={question} tabIndex={-1}>
            Stop sharing with class {label}? Its students will no longer see this lesson. Their
            exit-ticket answers are kept, and come back if you share it again.
          </p>
          {unshare.isError && (
            <p role="alert" className="form-error">
              {unshare.error.message}
            </p>
          )}
          <div className="stop-sharing-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={unshare.isPending}
              // The row goes away once the class is removed, so wait on the promise rather
              // than a per-call callback, which would not run after the row has gone.
              onClick={() =>
                unshare.mutateAsync(publication.class_id).then(onStopped, () => undefined)
              }
            >
              {unshare.isPending ? "Stopping…" : `Yes, stop sharing with ${label}`}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              disabled={unshare.isPending}
              onClick={() => setAsking(false)}
            >
              Keep sharing
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
