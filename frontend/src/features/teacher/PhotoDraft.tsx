import { useState, type FormEvent } from "react";

import {
  lessonImageUrl,
  useGenerateLesson,
  useUpdateLessonSource,
  type LessonDetail,
} from "../../api/lessons";
import { Field } from "../../components/Field";

const UNTITLED = "Untitled lesson";

/**
 * A lesson from a photo stops here before its content is made: the teacher compares the text read
 * from the photo with the photo, corrects it and gives the lesson a title. Text read from a photo
 * can be wrong, and everything the children get is made from it.
 */
export function PhotoDraft({ lesson }: { lesson: LessonDetail }) {
  const [title, setTitle] = useState(lesson.title === UNTITLED ? "" : lesson.title);
  const [text, setText] = useState(lesson.source_text);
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
      if (title.trim() !== lesson.title || text.trim() !== lesson.source_text) {
        await save.mutateAsync({ title: title.trim(), source_text: text.trim() });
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
