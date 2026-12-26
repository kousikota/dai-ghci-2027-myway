import { Link } from "react-router-dom";

import { LANGUAGE_NAMES, STATUS_NAMES, useMyLessons, type LessonSummary } from "../../api/lessons";
import { formatDate } from "./format";

/** The teacher's lessons, newest first, each with its status in words (not colour alone). */
export function LessonList() {
  const lessons = useMyLessons();

  if (lessons.isPending) return <p role="status">Loading your lessons…</p>;
  if (lessons.isError) {
    return (
      <p role="alert" className="form-error">
        {lessons.error.message}
      </p>
    );
  }
  if (lessons.data.length === 0) {
    return (
      <div className="panel empty-state">
        <p>No lessons yet. Start one from a textbook chapter or a photo of a page.</p>
      </div>
    );
  }
  return (
    <ul className="lesson-list">
      {lessons.data.map((lesson) => (
        <LessonRow key={lesson.id} lesson={lesson} />
      ))}
    </ul>
  );
}

function LessonRow({ lesson }: { lesson: LessonSummary }) {
  const details = [
    `Class ${lesson.grade}`,
    lesson.subject_name,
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
