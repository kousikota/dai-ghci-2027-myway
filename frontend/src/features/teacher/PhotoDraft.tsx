import { useState, type FormEvent } from "react";

import {
  LANGUAGE_NAMES,
  lessonImageUrl,
  useChapters,
  useGenerateLesson,
  useUpdateLessonSource,
  type Board,
  type Chapter,
  type ChapterPart,
  type LessonDetail,
} from "../../api/lessons";
import { Field } from "../../components/Field";
import { SelectField, type Choice } from "../../components/SelectField";
import { chapterName, lessonTitle } from "./chapterParts";

const UNTITLED = "Untitled lesson";

/** What a photo can be linked to: a chapter, or one part of a chapter that has several lessons. */
interface Link {
  value: string;
  chapter: Chapter;
  part: ChapterPart | undefined;
}

function linkValue(chapterId: string, part: number) {
  return `${chapterId}|${part}`;
}

function links(chapters: Chapter[]): Link[] {
  return chapters.flatMap((chapter): Link[] =>
    chapter.parts.length > 0
      ? chapter.parts.map((part) => ({ value: linkValue(chapter.id, part.part), chapter, part }))
      : [{ value: linkValue(chapter.id, 1), chapter, part: undefined }],
  );
}

function linkLabel(link: Link, lesson: LessonDetail) {
  const several = link.chapter.parts.length > 1;
  const name =
    several && link.part
      ? `${chapterName(link.chapter)}: ${link.part.name}`
      : chapterName(link.chapter);
  return link.part?.languages.includes(lesson.language) ? `${name} (ready)` : name;
}

/**
 * A lesson from a photo stops here before its content is made: the teacher compares the text read
 * from the photo with the photo, corrects it and gives the lesson a title. Text read from a photo
 * can be wrong, and everything the children get is made from it.
 */
export function PhotoDraft({ lesson }: { lesson: LessonDetail }) {
  const [title, setTitle] = useState(lesson.title === UNTITLED ? "" : lesson.title);
  const [text, setText] = useState(lesson.source_text);
  const [chosen, setChosen] = useState(
    lesson.chapter_id ? linkValue(lesson.chapter_id, lesson.chapter_part) : "",
  );
  const chapters = useChapters(lesson.board as Board, lesson.grade);
  const choices = links((chapters.data ?? []).filter((c) => c.subject === lesson.subject));
  const chapterChoices: Choice[] = choices.map((link) => ({
    value: link.value,
    label: linkLabel(link, lesson),
  }));
  const linked = choices.find((link) => link.value === chosen);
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
      // Until the chapter list has loaded, the link is left as it was.
      const chapter_id = linked ? linked.chapter.id : chosen ? lesson.chapter_id : null;
      const chapter_part = linked ? (linked.part?.part ?? 1) : chosen ? lesson.chapter_part : 1;
      if (
        title.trim() !== lesson.title ||
        text.trim() !== lesson.source_text ||
        chapter_id !== lesson.chapter_id ||
        chapter_part !== lesson.chapter_part
      ) {
        await save.mutateAsync({
          title: title.trim(),
          source_text: text.trim(),
          chapter_id,
          chapter_part,
        });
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
            value={chosen}
            hint={
              linked
                ? linked.part?.languages.includes(lesson.language)
                  ? `Its prepared content in ${language} will be used.${
                      linked.part.covers ? ` It covers: ${linked.part.covers}` : ""
                    }`
                  : `This chapter has no content prepared in ${language} yet.`
                : `Optional. If the page is from a chapter marked (ready), choose it to use its prepared content.`
            }
            onChange={(e) => {
              const next = choices.find((link) => link.value === e.target.value);
              setChosen(e.target.value);
              if (next && !title.trim()) setTitle(lessonTitle(next.chapter, next.part));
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
