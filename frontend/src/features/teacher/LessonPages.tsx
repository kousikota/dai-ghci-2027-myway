import { Link, useParams } from "react-router-dom";

import { ApiError } from "../../api/client";
import { LANGUAGE_NAMES, useLesson } from "../../api/lessons";
import { ArrowLeftIcon } from "../../components/icons";
import { formatDate } from "./format";
import { LessonContent } from "./LessonContent";
import { PublishPanel } from "./PublishPanel";
import { ResultsPanel } from "./ResultsPanel";
import { StatusChip } from "./LessonList";
import { TeacherShell } from "./TeacherShell";

function BackToLessons() {
  return (
    <Link to="/teacher" className="back-link">
      <ArrowLeftIcon size={20} />
      Back to your lessons
    </Link>
  );
}

/** One lesson: its details, then its summary, worksheets and audio. */
export function LessonPage() {
  return <TeacherShell>{() => <LessonDetails />}</TeacherShell>;
}

function LessonDetails() {
  const { lessonId } = useParams();
  const id = Number(lessonId);
  if (!Number.isInteger(id) || id < 1) return <LessonNotFound />;
  return <LessonOverview lessonId={id} />;
}

function LessonOverview({ lessonId }: { lessonId: number }) {
  const lesson = useLesson(lessonId);

  if (lesson.isPending) {
    return (
      <p role="status" className="page">
        Loading the lesson…
      </p>
    );
  }
  if (lesson.isError) {
    if (lesson.error instanceof ApiError && lesson.error.status === 404) return <LessonNotFound />;
    return (
      <section className="page">
        <BackToLessons />
        <p role="alert" className="form-error">
          {lesson.error.message}
        </p>
      </section>
    );
  }

  const data = lesson.data;
  const details = [
    data.board,
    `Class ${data.grade}`,
    data.subject_name,
    LANGUAGE_NAMES[data.language],
    data.source === "image" ? "From a photo" : "From the textbook",
  ];
  return (
    <section className="page">
      <BackToLessons />
      <div className="page-title-row">
        <h1>{data.title}</h1>
        <StatusChip status={data.status} />
      </div>
      <p className="lesson-meta">{details.join(" · ")}</p>
      <p className="lesson-meta">
        Started {formatDate(data.created_at)} · Updated {formatDate(data.updated_at)}
      </p>
      {data.pack && <PublishPanel lesson={data} />}
      <ResultsPanel lesson={data} />
      <LessonContent lesson={data} />
    </section>
  );
}

function LessonNotFound() {
  return (
    <section className="page">
      <BackToLessons />
      <div className="panel">
        <h1>Lesson not found</h1>
        <p>It may have been made by another teacher, or the link is wrong.</p>
      </div>
    </section>
  );
}
