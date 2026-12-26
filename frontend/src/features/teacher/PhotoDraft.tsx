import { useState, type FormEvent } from "react";

import {
  LANGUAGE_NAMES,
  lessonImageUrl,
  useChapters,
  useGenerateLesson,
  useUpdateLessonSource,
  type Board,
  type Chapter,
  type LessonDetail,
} from "../../api/lessons";
import { Field } from "../../components/Field";
import { SelectField, type Choice } from "../../components/SelectField";

const UNTITLED = "Untitled lesson";

function chapterLabel(chapter: Chapter, lesson: LessonDetail) {
  const name = chapter.number ? `${chapter.number}. ${chapter.title}` : chapter.title;
  return chapter.ready_made.includes(lesson.language) ? `${name} (ready)` : name;
}

/**
 * A lesson from a photo stops here before its content is made: the teacher compares the text read
 * from the photo with the photo, corrects it and gives the lesson a title. Text read from a photo
 * can be wrong, and everything the children get is made from it.
 */
export function PhotoDraft({ lesson }: { lesson: LessonDetail }) {
  const [title, setTitle] = useState(lesson.title === UNTITLED ? "" : lesson.title);
  const [text, setText] = useState(lesson.source_text);
  const [chapterId, setChapterId] = useState(lesson.chapter_id ?? "");
  const chapters = useChapters(lesson.board as Board, lesson.grade);
  const subjectChapters = (chapters.data ?? []).filter((c) => c.subject === lesson.subject);
  const chapterChoices: Choice[] = subjectChapters.map((c) => ({
    value: c.id,
    label: chapterLabel(c, lesson),
  }));
  const linked = subjectChapters.find((c) => c.id === chapterId);
  const language = LANGUAGE_NAMES[lesson.language];
  const [problem, setProblem] = useState("");
  const save = useUpdateLessonSource(lesson.id);
  const generate = useGenerateLesson(lesson.id);
  const busy = save.isPending || generate.isPending;
  const failed = save.error ?? generate.error;

  async function makeContent(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !text.trim()) {
      setProblem("Give the lesson a title, and keep some text to make it from.");
      return;
    }
    setProblem("");
    save.reset();
    generate.reset();
    try {
      const chapter_id = chapterId || null;
      if (
        title.trim() !== lesson.title ||
        text.trim() !== lesson.source_text ||
        chapter_id !== lesson.chapter_id
      ) {
        await save.mutateAsync({ title: title.trim(), source_text: text.trim(), chapter_id });
      }
      await generate.mutateAsync();
    } catch {
      // Shown below from the mutation's error.
    }
  }

  return (
    <div className="panel photo-draft">
      <h2>Check the text from your photo</h2>
      <ol className="draft-steps">
        <li className="draft-step-done">Photo uploaded</li>
        <li className="draft-step-now" aria-current="step">
          Check the text
        </li>
        <li>Make the content</li>
      </ol>
      <p>
        This is what we read from your photo. Fix any mistakes and give the lesson a title: the
        summary, worksheets and audio are made from this text.
      </p>

      <div className="photo-draft-grid">
        <figure className="photo-draft-photo">
          <img src={lessonImageUrl(lesson.id)} alt="The photo you uploaded" />
          <figcaption>Your photo</figcaption>
        </figure>

        <form className="form" onSubmit={makeContent} noValidate>
          {lesson.source_unsure.length > 0 && (
            <div className="unsure-note" role="note">
              <p className="unsure-title">We could not read these parts clearly:</p>
              <ul>
                {lesson.source_unsure.map((part) => (
                  <li key={part}>
                    <mark>{part}</mark>
                  </li>
                ))}
              </ul>
              <p>Check them against the photo, and type the right words in the text.</p>
            </div>
          )}
          <SelectField
            label="Which chapter is this page from?"
            choices={chapterChoices}
            placeholder={chapters.isFetching ? "Loading chapters…" : "Not from a library chapter"}
            value={chapterId}
            hint={
              linked
                ? linked.ready_made.includes(lesson.language)
                  ? `This chapter's prepared content in ${language} will be used.`
                  : `This chapter has no content prepared in ${language} yet.`
                : `Optional. If the page is from a chapter marked (ready), choose it to use its prepared content.`
            }
            onChange={(e) => {
              const next = subjectChapters.find((c) => c.id === e.target.value);
              setChapterId(e.target.value);
              if (next && !title.trim()) setTitle(next.title);
            }}
          />
          <Field
            label="Lesson title"
            value={title}
            placeholder="For example: Equal groups"
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="field">
            <label htmlFor="photo-draft-text">Text from the photo</label>
            <textarea
              id="photo-draft-text"
              className="photo-draft-text"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          {problem && (
            <p role="alert" className="form-error">
              {problem}
            </p>
          )}
          {failed && !busy && (
            <p role="alert" className="form-error">
              {failed.message}
            </p>
          )}
          {busy && (
            <p role="status">{save.isPending ? "Saving your changes…" : "Making your lesson…"}</p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Make the content
          </button>
          <p className="field-hint">Your changes are saved when you make the content.</p>
        </form>
      </div>
    </div>
  );
}
