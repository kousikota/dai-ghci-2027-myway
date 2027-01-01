import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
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
import { useMyClasses } from "../../api/teacher";
import { BookIcon, CameraIcon } from "../../components/icons";
import { SelectField, type Choice } from "../../components/SelectField";
import { chapterName, lessonTitle } from "./chapterParts";
import { compressImage } from "./compressImage";

const BOARD_CHOICES: Choice[] = BOARDS.map((board) => ({
  value: board,
  label: board,
}));
const GRADE_CHOICES: Choice[] = GRADES.map((grade) => ({
  value: String(grade),
  label: `Class ${grade}`,
}));

/**
 * The board and grade pick the chapter list; the subjects come from that list.
 *
 * For a chapter the teacher picks a board and a grade, as the library is arranged. For a photo
 * they pick one of their own classes (4A, 6B), which gives the board and the grade, and a teacher
 * with a single class has it picked already. A teacher with no classes yet picks a board and a
 * grade for a photo too. The subject is kept when it is still offered after a switch.
 */
function useClassChapters(source: Source) {
  const myClasses = useMyClasses();
  const own = myClasses.data ?? [];
  const byClass = source === "photo" && own.length > 0;
  const [chosenBoard, setBoard] = useState<Board>("NCERT");
  const [chosenGrade, setGrade] = useState("");
  const [picked, setPicked] = useState("");
  const [chosenSubject, setSubject] = useState("");

  const onlyClass = own.length === 1 ? own[0] : undefined;
  const classValue = picked || (onlyClass ? String(onlyClass.id) : "");
  const ownClass = own.find((c) => String(c.id) === classValue);
  const classChoices: Choice[] = byClass
    ? own.map((c) => ({
        value: String(c.id),
        label: `Class ${c.label} (${c.board})`,
      }))
    : GRADE_CHOICES;
  const board = byClass ? (ownClass?.board ?? null) : chosenBoard;
  const grade = byClass
    ? (ownClass?.grade ?? null)
    : chosenGrade
      ? Number(chosenGrade)
      : null;
  const chapters = useChapters(board ?? "NCERT", board ? grade : null);

  const subjects = new Map<string, string>();
  for (const chapter of chapters.data ?? [])
    subjects.set(chapter.subject, chapter.subject_name);
  const subjectChoices: Choice[] = [...subjects].map(([value, label]) => ({
    value,
    label,
  }));
  const subject = subjects.has(chosenSubject) ? chosenSubject : "";

  return {
    board,
    byClass,
    classValue: byClass ? classValue : chosenGrade,
    classChoices,
    classesLoading: byClass && myClasses.isPending,
    grade,
    subject,
    chapters,
    subjectChoices,
    chooseBoard(value: string) {
      setBoard(value as Board);
    },
    chooseClass(value: string) {
      if (byClass) setPicked(value);
      else setGrade(value);
    },
    chooseSubject: setSubject,
  };
}

function languageChoices(ready: Language[]): Choice[] {
  return LANGUAGES.map((language) => ({
    value: language,
    label: ready.includes(language)
      ? `${LANGUAGE_NAMES[language]} (ready)`
      : LANGUAGE_NAMES[language],
  }));
}

function chapterLabel(chapter: Chapter) {
  const name = chapterName(chapter);
  if (!chapter.text_available) return `${name} (text not downloaded)`;
  // A sample chapter that has a prepared lesson is marked ready, like any other.
  if (chapter.parts.length > 1)
    return `${name} (ready: ${chapter.parts.length} lessons)`;
  if (chapter.ready_made.length > 0) return `${name} (ready)`;
  if (chapter.placeholder) return `${name} (sample)`;
  return name;
}

type Source = "chapter" | "photo";

const MAX_PHOTO_MB = 10;

/**
 * One form for both ways to start a lesson: a chapter from the library, or a photo of a page.
 * A chapter is found by board, grade, subject and chapter. A photo needs only the teacher's class
 * (which gives the board and grade), the subject and the language.
 */
export function StartLesson() {
  const navigate = useNavigate();
  const [source, setSource] = useState<Source>("chapter");
  const pick = useClassChapters(source);
  const [chapterId, setChapterId] = useState("");
  const [partNumber, setPartNumber] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [language, setLanguage] = useState<Language>("en");
  const [problem, setProblem] = useState("");
  const startChapter = useStartChapterLesson();
  const startPhoto = useStartPhotoLesson();
  const start = source === "chapter" ? startChapter : startPhoto;

  const subjectChapters = (pick.chapters.data ?? []).filter(
    (c) => c.subject === pick.subject,
  );
  const chapter = subjectChapters.find((c) => c.id === chapterId);
  const chapterChoices: Choice[] = subjectChapters.map((c) => ({
    value: c.id,
    label: chapterLabel(c),
    disabled: !c.text_available,
  }));
  // A lesson teaches one part of a chapter. With one prepared lesson it is used; with several,
  // the teacher picks the part they are teaching.
  const parts = chapter?.parts ?? [];
  const part =
    parts.length === 1
      ? parts[0]
      : parts.find((p) => String(p.part) === partNumber);
  const partChoices: Choice[] = parts.map((p) => ({
    value: String(p.part),
    label: `${p.part}. ${p.name}`,
  }));
  const ready =
    part?.languages ?? (parts.length > 1 ? [] : (chapter?.ready_made ?? []));
  const readyIn = ready.map((l) => LANGUAGE_NAMES[l]).join(", ");

  function chooseChapter(id: string) {
    setChapterId(id);
    setPartNumber("");
  }
  const opened = {
    onSuccess: (lesson: { id: number }) =>
      navigate(`/teacher/lessons/${lesson.id}`),
  };

  function chooseSource(next: Source) {
    setSource(next);
    setProblem("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (source === "chapter") {
      if (!chapter) {
        setProblem("Choose a board, a class, a subject and a chapter first.");
        return;
      }
      if (parts.length > 1 && !part) {
        setProblem("Choose which part of the chapter to teach.");
        return;
      }
      setProblem("");
      startChapter.mutate(
        { chapter_id: chapter.id, language, part: part?.part ?? 1 },
        opened,
      );
      return;
    }
    if (!photo || !pick.board || !pick.grade || !pick.subject) {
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
    form.append("grade", String(pick.grade));
    form.append("subject", pick.subject);
    form.append("language", language);
    startPhoto.mutate(form, opened);
  }

  return (
    <section className="panel start-panel" aria-labelledby="start-title">
      <h2 id="start-title">Make a new lesson</h2>
      <form className="form" onSubmit={submit} noValidate>
        <fieldset className="source-switch">
          <legend>Start from</legend>
          <SourceOption
            value="chapter"
            current={source}
            onChoose={chooseSource}
            icon={<BookIcon size={26} />}
            title="A textbook chapter"
            note="Pick one from the library."
          />
          <SourceOption
            value="photo"
            current={source}
            onChoose={chooseSource}
            icon={<CameraIcon size={26} />}
            title="A photo"
            note="A page, the blackboard or your notes."
          />
        </fieldset>

        {source === "photo" && <PhotoDrop photo={photo} onPhoto={setPhoto} />}

        <div className="start-fields">
          {!pick.byClass && (
            <SelectField
              label="Board"
              choices={BOARD_CHOICES}
              value={pick.board ?? "NCERT"}
              onChange={(e) => {
                pick.chooseBoard(e.target.value);
                chooseChapter("");
              }}
            />
          )}
          <SelectField
            label="Class"
            choices={pick.classChoices}
            placeholder={
              pick.classesLoading ? "Loading classes…" : "Choose a class"
            }
            value={pick.classValue}
            onChange={(e) => {
              pick.chooseClass(e.target.value);
              chooseChapter("");
            }}
          />
          <SelectField
            label="Subject"
            choices={pick.subjectChoices}
            placeholder={
              pick.chapters.isFetching
                ? "Loading subjects…"
                : "Choose a subject"
            }
            value={pick.subject}
            disabled={!pick.grade}
            onChange={(e) => {
              pick.chooseSubject(e.target.value);
              chooseChapter("");
            }}
          />
          <SelectField
            label="Language"
            choices={languageChoices(source === "chapter" ? ready : [])}
            value={language}
            hint={
              source === "chapter" && chapter && (part || parts.length <= 1)
                ? readyIn
                  ? `Ready in ${readyIn}.`
                  : "Not prepared yet in any language."
                : undefined
            }
            onChange={(e) => setLanguage(e.target.value as Language)}
          />
          {source === "chapter" && (
            <div className="start-field-wide">
              <SelectField
                label="Chapter"
                choices={chapterChoices}
                placeholder="Choose a chapter"
                value={chapterId}
                disabled={!pick.subject}
                hint="Chapters marked (ready) have content prepared for the demo."
                onChange={(e) => chooseChapter(e.target.value)}
              />
            </div>
          )}
          {source === "chapter" && parts.length > 1 && (
            <div className="start-field-wide">
              <SelectField
                label="Part of the chapter"
                choices={partChoices}
                placeholder="Choose a part"
                value={partNumber}
                hint="A lesson teaches one part of a chapter. Choose the part you are teaching."
                onChange={(e) => setPartNumber(e.target.value)}
              />
            </div>
          )}
          {source === "chapter" && chapter && part && (
            <p className="part-note start-field-wide" role="note">
              <strong>{lessonTitle(chapter, part)}.</strong> This lesson teaches
              one part of the chapter{part.covers ? `: ${part.covers}` : "."}
            </p>
          )}
        </div>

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
                <Link to={`/teacher/lessons/${start.error.lessonId}`}>
                  open it
                </Link>
                .
              </p>
            )}
          </div>
        )}
        {start.isPending && (
          <p role="status">
            {source === "chapter"
              ? "Making your lesson…"
              : "Reading the photo…"}
          </p>
        )}
        <button
          type="submit"
          className="btn btn-primary start-submit"
          disabled={start.isPending}
        >
          Make the lesson
        </button>
      </form>
    </section>
  );
}

function SourceOption({
  value,
  current,
  onChoose,
  icon,
  title,
  note,
}: {
  value: Source;
  current: Source;
  onChoose: (value: Source) => void;
  icon: ReactNode;
  title: string;
  note: string;
}) {
  return (
    <label className={`source-option source-${value}`}>
      <input
        type="radio"
        name="start-source"
        value={value}
        checked={current === value}
        onChange={() => onChoose(value)}
      />
      <span className="source-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="source-text">
        <span className="source-title">{title}</span>
        <span className="source-note">{note}</span>
      </span>
    </label>
  );
}

/** A large drop area for the photo, with a preview once one is chosen. */
function PhotoDrop({
  photo,
  onPhoto,
}: {
  photo: File | null;
  onPhoto: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const shown = useRef<string | null>(null);

  // Free the last preview when the form goes away.
  useEffect(
    () => () => {
      if (shown.current) URL.revokeObjectURL(shown.current);
    },
    [],
  );

  function choose(file: File | null) {
    if (shown.current) URL.revokeObjectURL(shown.current);
    shown.current =
      file && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : null;
    setPreview(shown.current);
    onPhoto(file);
  }

  return (
    <div className="photo-drop">
      <input
        id="start-photo-file"
        className="visually-hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-describedby="start-photo-hint"
        onChange={(e) => choose(e.target.files?.[0] ?? null)}
      />
      <label htmlFor="start-photo-file" className="photo-drop-area">
        {preview ? (
          <img src={preview} alt="" className="photo-drop-preview" />
        ) : (
          <span className="photo-drop-icon" aria-hidden="true">
            <CameraIcon size={34} />
          </span>
        )}
        <span className="photo-drop-title">
          {photo ? "Change the photo" : "Upload textbook page"}
        </span>
      </label>
      <p id="start-photo-hint" className="photo-drop-hint">
        {photo
          ? `Chosen: ${photo.name}`
          : "Take a photo or choose a file: JPEG, PNG or WebP. On a phone you can take it now."}
      </p>
    </div>
  );
}
