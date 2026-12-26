import { useState, type FormEvent } from "react";

import { usePublishLesson, type LessonDetail } from "../../api/lessons";
import { useMyClasses, type ClassSummary } from "../../api/teacher";
import { formatDate } from "./format";

function suits(lesson: LessonDetail, schoolClass: ClassSummary) {
  return schoolClass.grade === lesson.grade && schoolClass.board === lesson.board;
}

/**
 * Give the lesson to the teacher's classes. Publishing is the teacher's approval: after it the
 * students of those classes see the lesson, and its content can no longer be changed. Classes
 * of the lesson's board and grade are ticked to start with.
 */
export function PublishPanel({ lesson }: { lesson: LessonDetail }) {
  const classes = useMyClasses();
  const publish = usePublishLesson(lesson.id);
  const [picked, setPicked] = useState<Set<number> | null>(null);
  const [problem, setProblem] = useState("");

  const publishedIds = new Set(lesson.published_to.map((p) => p.class_id));
  const open = (classes.data ?? []).filter((c) => !publishedIds.has(c.id));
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
            <li key={p.class_id}>
              <strong>Class {p.label}</strong> since {formatDate(p.published_at)}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          When you publish, the students in these classes can open the lesson: each child chooses
          the version that suits them. After that the lesson can no longer be changed.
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
                      · this lesson is for {lesson.board} Class {lesson.grade}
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
