import { Link } from "react-router-dom";

import { LANGUAGE_NAMES, STATUS_NAMES, useMyLessons, type LessonSummary } from "../../api/lessons";
import { Fold } from "./Fold";
import { countOf, formatDate } from "./format";

/** Lessons grouped by subject, subjects in alphabetical order, each keeping the newest first. */
function bySubject(lessons: LessonSummary[]) {
  const groups = new Map<string, LessonSummary[]>();
  for (const lesson of lessons) {
    groups.set(lesson.subject_name, [...(groups.get(lesson.subject_name) ?? []), lesson]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * The teacher's lessons under their subjects, newest first, each with its status in words (not
 * colour alone). Each subject opens and closes.
 */
export function LessonList() {
  const lessons = useMyLessons();

  if (lessons.isPending) {
    return (
      <Fold title="Recent lessons" bare>
        <p role="status">Loading your lessons…</p>
      </Fold>
    );
  }
  if (lessons.isError) {
    return (
      <Fold title="Recent lessons" bare>
        <p role="alert" className="form-error">
          {lessons.error.message}
        </p>
      </Fold>
    );
  }
  if (lessons.data.length === 0) {
    return (
      <Fold title="Recent lessons" bare>
        <div className="panel empty-state">
          <p>No lessons yet. Start one from a textbook chapter or a photo of a page.</p>
        </div>
      </Fold>
    );
  }
  return (
    <Fold title="Recent lessons" note={countOf(lessons.data.length, "lesson")} bare>
      {bySubject(lessons.data).map(([subject, group]) => (
        <Fold key={subject} title={subject} note={countOf(group.length, "lesson")} open>
          <ul className="lesson-list">
            {group.map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} />
            ))}
          </ul>
        </Fold>
      ))}
    </Fold>
  );
}

function LessonRow({ lesson }: { lesson: LessonSummary }) {
  const details = [
    `Class ${lesson.grade}`,
    LANGUAGE_NAMES[lesson.language],
    lesson.source === "image" ? "From a photo" : "From the textbook",
  ];
  const classes = lesson.published_to.map((publication) => publication.label).join(", ");

  return (
    <li className="panel lesson-row">
      <div className="lesson-row-main">
        <h3>
          <Link to={`/teacher/lessons/${lesson.id}`}>{lesson.title}</Link>
        </h3>
        <p className="lesson-meta">{details.join(" · ")}</p>
        <p className="lesson-meta">
          Updated {formatDate(lesson.updated_at)}
          {classes && <> · Published to {classes}</>}
        </p>
      </div>
      <StatusChip status={lesson.status} />
    </li>
  );
}

export function StatusChip({ status }: { status: LessonSummary["status"] }) {
  return <span className={`status-chip status-${status}`}>{STATUS_NAMES[status]}</span>;
}
