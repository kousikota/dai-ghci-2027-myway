import type { Chapter, ChapterPart, Language } from "../../api/lessons";

/** "9. Equal Groups": a chapter as the book numbers it. */
export function chapterName(chapter: Chapter) {
  return chapter.number ? `${chapter.number}. ${chapter.title}` : chapter.title;
}

/** "Equal Groups: Groups and tens": the chapter, then the part of it a lesson teaches. */
export function lessonTitle(chapter: Chapter, part: ChapterPart | undefined) {
  if (!part?.name || part.name.toLowerCase() === chapter.title.toLowerCase()) return chapter.title;
  return `${chapter.title}: ${part.name}`;
}

/** Whether any prepared lesson of the chapter is ready in a language. */
export function readyIn(chapter: Chapter, language: Language) {
  return chapter.parts.some((part) => part.languages.includes(language));
}
