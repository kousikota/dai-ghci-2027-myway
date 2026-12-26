import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  BOARDS,
  GRADES,
  LANGUAGES,
  LANGUAGE_NAMES,
  LessonStartError,
  useChapters,
  useStartChapterLesson,
  useStartPhotoLesson,
  type Board,
  type Chapter,
  type Language,
} from "../../api/lessons";
import { BookIcon, CameraIcon } from "../../components/icons";
import { SelectField, type Choice } from "../../components/SelectField";
import { compressImage } from "./compressImage";

/** The teacher's two ways to start a lesson: a chapter from the library, or a photo. */
export function StartLesson() {
  return (
    <div className="start-grid">
      <ChapterStart />
      <PhotoStart />
    </div>
  );
}

const BOARD_CHOICES: Choice[] = BOARDS.map((board) => ({ value: board, label: board }));
const GRADE_CHOICES: Choice[] = GRADES.map((grade) => ({ value: String(grade), label: `Class ${grade}` }));

/** Board and class pick the chapter list; the subjects come from that list. */
function useClassChapters() {
  const [board, setBoard] = useState<Board>("NCERT");
  const [grade, setGrade] = useState("");
  const [subject, setSubject] = useState("");
  const chapters = useChapters(board, grade ? Number(grade) : null);

  const subjects = new Map<string, string>();
  for (const chapter of chapters.data ?? []) subjects.set(chapter.subject, chapter.subject_name);
  const subjectChoices: Choice[] = [...subjects].map(([value, label]) => ({ value, label }));

  return {
    board,
    grade,
    subject,
    chapters,
    subjectChoices,
    chooseBoard(value: string) {
      setBoard(value as Board);
      setSubject("");
    },
    chooseGrade(value: string) {
      setGrade(value);
      setSubject("");
    },
    chooseSubject: setSubject,
  };
}

function languageChoices(chapter: Chapter | undefined): Choice[] {
  return LANGUAGES.map((language) => ({
    value: language,
    label: chapter?.ready_made.includes(language)
      ? `${LANGUAGE_NAMES[language]} (ready)`
      : LANGUAGE_NAMES[language],
  }));
}

function chapterLabel(chapter: Chapter) {
  const name = chapter.number ? `${chapter.number}. ${chapter.title}` : chapter.title;
  if (!chapter.text_available) return `${name} (text not downloaded)`;
  if (chapter.placeholder) return `${name} (sample)`;
  if (chapter.ready_made.length > 0) return `${name} (ready)`;
  return name;
}

function ChapterStart() {
  const navigate = useNavigate();
  const pick = useClassChapters();
  const [chapterId, setChapterId] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const [problem, setProblem] = useState("");
  const start = useStartChapterLesson();

  const subjectChapters = (pick.chapters.data ?? []).filter((c) => c.subject === pick.subject);
  const chapter = subjectChapters.find((c) => c.id === chapterId);
  const chapterChoices: Choice[] = subjectChapters.map((c) => ({
    value: c.id,
    label: chapterLabel(c),
    disabled: !c.text_available,
  }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!chapter) {
      setProblem("Choose a class, a subject and a chapter first.");
      return;
    }
    setProblem("");
    start.mutate(
      { chapter_id: chapter.id, language },
      { onSuccess: (lesson) => navigate(`/teacher/lessons/${lesson.id}`) },
    );
  }

  const readyIn = chapter?.ready_made.map((l) => LANGUAGE_NAMES[l]).join(", ");
  return (
    <section className="panel start-card" aria-labelledby="start-chapter">
      <div className="start-card-title">
        <span className="start-icon start-icon-book">
          <BookIcon size={26} />
        </span>
        <h2 id="start-chapter">Choose a chapter</h2>
      </div>
      <p className="field-hint">Pick a chapter from the textbook library.</p>
      <form className="form" onSubmit={submit} noValidate>
        <SelectField
          label="Board"
          choices={BOARD_CHOICES}
          value={pick.board}
          onChange={(e) => {
            pick.chooseBoard(e.target.value);
            setChapterId("");
          }}
        />
        <SelectField
          label="Class"
          choices={GRADE_CHOICES}
          placeholder="Choose a class"
          value={pick.grade}
          onChange={(e) => {
            pick.chooseGrade(e.target.value);
            setChapterId("");
          }}
        />
        <SelectField
          label="Subject"
          choices={pick.subjectChoices}
          placeholder={pick.chapters.isFetching ? "Loading subjects…" : "Choose a subject"}
          value={pick.subject}
          disabled={!pick.grade}
          onChange={(e) => {
            pick.chooseSubject(e.target.value);
            setChapterId("");
          }}
        />
        <SelectField
          label="Chapter"
          choices={chapterChoices}
          placeholder="Choose a chapter"
          value={chapterId}
          disabled={!pick.subject}
          hint="Chapters marked (ready) have content prepared for the demo."
          onChange={(e) => setChapterId(e.target.value)}
        />
        <SelectField
          label="Language"
          choices={languageChoices(chapter)}
          value={language}
          hint={chapter && (readyIn ? `Ready in ${readyIn}.` : "Not prepared yet in any language.")}
          onChange={(e) => setLanguage(e.target.value as Language)}
        />
        {pick.chapters.isError && (
          <p role="alert" className="form-error">
            {pick.chapters.error.message}
          </p>
        )}
        {problem && (
          <p role="alert" className="form-error">
            {problem}
          </p>
        )}
        {start.isError && (
          <div role="alert" className="form-error">
            <p>{start.error.message}</p>
            {start.error instanceof LessonStartError && (
              <p>
                The lesson is saved as a draft:{" "}
                <Link to={`/teacher/lessons/${start.error.lessonId}`}>open it</Link>.
              </p>
            )}
          </div>
        )}
        {start.isPending && <p role="status">Making your lesson…</p>}
        <button type="submit" className="btn btn-primary" disabled={start.isPending}>
          Make the lesson
        </button>
      </form>
    </section>
  );
}

const MAX_PHOTO_MB = 10;

function PhotoStart() {
  const navigate = useNavigate();
  const pick = useClassChapters();
  const [photo, setPhoto] = useState<File | null>(null);
  const [language, setLanguage] = useState<Language>("en");
  const [problem, setProblem] = useState("");
  const start = useStartPhotoLesson();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!photo || !pick.grade || !pick.subject) {
      setProblem("Choose a photo, a class and a subject first.");
      return;
    }
    const upload = await compressImage(photo);
    if (upload.size > MAX_PHOTO_MB * 1_000_000) {
      setProblem(`The photo is too large. Use one under ${MAX_PHOTO_MB} MB.`);
      return;
    }
    setProblem("");
    const form = new FormData();
    form.append("image", upload);
    form.append("board", pick.board);
    form.append("grade", pick.grade);
    form.append("subject", pick.subject);
    form.append("language", language);
    start.mutate(form, { onSuccess: (lesson) => navigate(`/teacher/lessons/${lesson.id}`) });
  }

  return (
    <section className="panel start-card" aria-labelledby="start-photo">
      <div className="start-card-title">
        <span className="start-icon start-icon-camera">
          <CameraIcon size={26} />
        </span>
        <h2 id="start-photo">Upload a photo</h2>
      </div>
      <p className="field-hint">A clear photo of a textbook page, the blackboard or your notes.</p>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="start-photo-file">Photo</label>
          <p id="start-photo-hint" className="field-hint">
            JPEG, PNG or WebP. On a phone you can take the photo now.
          </p>
          <input
            id="start-photo-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-describedby="start-photo-hint"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
        </div>
        <SelectField
          label="Board"
          choices={BOARD_CHOICES}
          value={pick.board}
          onChange={(e) => pick.chooseBoard(e.target.value)}
        />
        <SelectField
          label="Class"
          choices={GRADE_CHOICES}
          placeholder="Choose a class"
          value={pick.grade}
          onChange={(e) => pick.chooseGrade(e.target.value)}
        />
        <SelectField
          label="Subject"
          choices={pick.subjectChoices}
          placeholder={pick.chapters.isFetching ? "Loading subjects…" : "Choose a subject"}
          value={pick.subject}
          disabled={!pick.grade}
          onChange={(e) => pick.chooseSubject(e.target.value)}
        />
        <SelectField
          label="Language"
          choices={languageChoices(undefined)}
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        />
        {problem && (
          <p role="alert" className="form-error">
            {problem}
          </p>
        )}
        {start.isError && (
          <p role="alert" className="form-error">
            {start.error.message}
          </p>
        )}
        {start.isPending && <p role="status">Reading the photo…</p>}
        <button type="submit" className="btn btn-primary" disabled={start.isPending}>
          Upload and read
        </button>
      </form>
    </section>
  );
}
