import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiSend, apiUpload } from "./client";

// Hand-written to match backend/app/schemas/lessons.py (openapi-typescript does not support
// TypeScript 6 yet). Keep the two in step when either changes.

export type Language = "en" | "ta" | "hi";
export type LessonStatus = "draft" | "generated" | "approved" | "published";
export type Board = "NCERT" | "Samacheer Kalvi";
export type Subject = "maths" | "english" | "evs" | "science" | "social";

export const BOARDS: Board[] = ["NCERT", "Samacheer Kalvi"];
export const GRADES = [3, 4, 5, 6] as const;
export const LANGUAGES: Language[] = ["en", "ta", "hi"];

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
};

export const STATUS_NAMES: Record<LessonStatus, string> = {
  draft: "Draft",
  generated: "Ready to review",
  approved: "Approved",
  published: "Published",
};

export interface Publication {
  class_id: number;
  label: string;
  published_at: string;
}

export interface LessonSummary {
  id: number;
  title: string;
  board: string;
  grade: number;
  subject: string;
  subject_name: string;
  language: Language;
  source: "image" | "preset";
  status: LessonStatus;
  created_at: string;
  updated_at: string;
  published_to: Publication[];
}

export interface ValidationIssue {
  rule: string;
  message: string;
}

/** One line on the teacher's "please check" list. */
export interface CheckItem {
  kind: "unsure" | "warning" | "enrichment";
  message: string;
}

export interface ValidationReport {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  please_check: CheckItem[];
}

// The learning pack, matching backend/app/schemas/pack.py.

export type PathwayKey = "curiosity" | "scaffolded" | "accessible";
export const PATHWAYS: PathwayKey[] = ["curiosity", "scaffolded", "accessible"];
export type Shape = "circle" | "triangle" | "square" | "diamond" | "plus";

export interface PackQuestion {
  q: string;
  /** For the teacher key only. */
  answer: string;
  /** Why the answer is right: for the teacher key only. Absent on exit-ticket questions. */
  explanation?: string;
  /** Printed under the question (scaffolded questions). */
  hints?: string[];
  lines?: number | null;
  options?: string[] | null;
}

/** One version: its summary, its handout sections and its audio script. */
export interface Pathway {
  summary?: string[] | null;
  big_idea?: string[] | null;
  words?: { word: string; help: string }[] | null;
  picture?: { svg: string; caption: string } | null;
  example?: { title: string; steps: string[] } | null;
  try_it?: PackQuestion[] | null;
  think?: string[] | null;
  audio?: string | null;
}

export interface Pack {
  meta: {
    title: string;
    subject: string;
    grade: number;
    board: string;
    language: Language;
    slug: string;
  };
  symbols: Record<PathwayKey, Shape>;
  labels?: Record<string, string> | null;
  tiers: Record<PathwayKey, Pathway>;
  exit_ticket: { a: PackQuestion[]; b: PackQuestion[] };
  teacher: { source_summary: string; unsure: string[]; enrichment: string[]; notes: string[] };
}

export interface LessonDetail extends LessonSummary {
  chapter_id: string | null;
  /** Which part of the chapter the lesson teaches. */
  chapter_part: number;
  has_image: boolean;
  source_text: string;
  source_unsure: string[];
  pack: Pack | null;
  report: ValidationReport | null;
  generated_by: string | null;
  generation_ms: number | null;
  approved_at: string | null;
}

/** A prepared lesson of a chapter: it teaches one part of the chapter, not all of it. */
export interface ChapterPart {
  part: number;
  /** The part's short name, such as "Groups and tens". */
  name: string;
  /** One line on what the lesson covers. */
  covers: string;
  languages: Language[];
}

export interface Chapter {
  id: string;
  board: Board;
  grade: number;
  subject: Subject;
  subject_name: string;
  title: string;
  book: string | null;
  number: number | null;
  source_url: string | null;
  /** A made-up placeholder chapter, not textbook content. */
  placeholder: boolean;
  /** False until the chapter's text is downloaded on the server. */
  text_available: boolean;
  /** Languages with content made ahead of time, for any part. */
  ready_made: Language[];
  /** The prepared lessons: one per part of the chapter that has content. */
  parts: ChapterPart[];
}

const LESSONS = ["teacher", "lessons"] as const;

/** The library's chapters for one board and class, in book order. */
export function useChapters(board: Board, grade: number | null) {
  return useQuery({
    queryKey: ["teacher", "chapters", board, grade],
    queryFn: ({ signal }) =>
      apiGet<Chapter[]>(
        `/teacher/chapters?board=${encodeURIComponent(board)}&grade=${grade}`,
        signal,
      ),
    enabled: grade !== null,
    staleTime: Infinity,
  });
}

/** Start a lesson from a chapter and make its pack straight away. */
export function useStartChapterLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { chapter_id: string; language: Language; part?: number }) => {
      const lesson = await apiSend<LessonDetail>("POST", "/teacher/lessons/preset", body);
      try {
        return await apiSend<LessonDetail>("POST", `/teacher/lessons/${lesson.id}/generate`);
      } catch (error) {
        throw new LessonStartError(lesson.id, error);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: LESSONS }),
  });
}

/** Start a lesson from a photo; the text read from it comes back for the teacher to check. */
export function useStartPhotoLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => apiUpload<LessonDetail>("/teacher/lessons/image", form),
    onSettled: () => queryClient.invalidateQueries({ queryKey: LESSONS }),
  });
}

/** The lesson was created but making its pack failed: it is kept as a draft. */
export class LessonStartError extends Error {
  readonly lessonId: number;

  constructor(lessonId: number, cause: unknown) {
    super(cause instanceof Error ? cause.message : "The lesson could not be made.");
    this.name = "LessonStartError";
    this.lessonId = lessonId;
  }
}

/** The signed-in teacher's lessons, newest first. */
export function useMyLessons() {
  return useQuery({
    queryKey: LESSONS,
    queryFn: ({ signal }) => apiGet<LessonSummary[]>("/teacher/lessons", signal),
  });
}

/** Make (or remake) a lesson's pack. */
export function useGenerateLesson(lessonId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend<LessonDetail>("POST", `/teacher/lessons/${lessonId}/generate`),
    onSuccess: (lesson) => queryClient.setQueryData([...LESSONS, lessonId], lesson),
    // Refresh the list only: the lesson itself is already up to date.
    onSettled: () => queryClient.invalidateQueries({ queryKey: LESSONS, exact: true }),
  });
}

/**
 * Publish a lesson to one or more of the teacher's classes. Publishing approves the lesson too,
 * after the same checks; a class it is already published to is left as it is.
 */
export function usePublishLesson(lessonId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (classIds: number[]) => {
      let lesson: LessonDetail | undefined;
      for (const class_id of classIds) {
        lesson = await apiSend<LessonDetail>("POST", `/teacher/lessons/${lessonId}/publish`, {
          class_id,
        });
        queryClient.setQueryData([...LESSONS, lessonId], lesson);
      }
      if (!lesson) throw new Error("Choose at least one class.");
      return lesson;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [...LESSONS, lessonId, "results"] });
      return queryClient.invalidateQueries({ queryKey: LESSONS, exact: true });
    },
  });
}

/**
 * Stop sharing a lesson with one class: its students no longer see it. Their answers are kept,
 * and show again if the lesson is shared with that class again.
 */
export function useUnshareLesson(lessonId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (classId: number) =>
      apiSend<LessonDetail>("DELETE", `/teacher/lessons/${lessonId}/publish/${classId}`),
    onSuccess: (lesson) => queryClient.setQueryData([...LESSONS, lessonId], lesson),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [...LESSONS, lessonId, "results"] });
      return queryClient.invalidateQueries({ queryKey: LESSONS, exact: true });
    },
  });
}

/** Save the teacher's corrections to a lesson's title and the text read from its photo. */
export function useUpdateLessonSource(lessonId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      title: string;
      source_text: string;
      chapter_id?: string | null;
      chapter_part?: number;
    }) => apiSend<LessonDetail>("PATCH", `/teacher/lessons/${lessonId}`, body),
    onSuccess: (lesson) => queryClient.setQueryData([...LESSONS, lessonId], lesson),
    onSettled: () => queryClient.invalidateQueries({ queryKey: LESSONS, exact: true }),
  });
}

/** Where the photo a lesson was made from is served (to its teacher only). */
export function lessonImageUrl(lessonId: number) {
  return `/api/teacher/lessons/${lessonId}/image`;
}

export interface SlipResult {
  answers: string[];
  correct: number;
  total: number;
  /** The face the student chose for "How did this feel?", or null when none was chosen. */
  feeling: "easy" | "okay" | "hard" | null;
  submitted_at: string;
}

/** One student's exit tickets. A name is only sent where the family agreed to it. */
export interface StudentResult {
  student_id: number;
  username: string;
  display_name: string | null;
  slip_a: SlipResult | null;
  slip_b: SlipResult | null;
}

export interface ClassResults {
  class_id: number;
  label: string;
  students: StudentResult[];
}

export interface LessonResults {
  lesson_id: number;
  title: string;
  classes: ClassResults[];
}

/** The exit-ticket answers of every class the lesson is shared with (teacher only). */
export function useLessonResults(lessonId: number, enabled: boolean) {
  return useQuery({
    queryKey: [...LESSONS, lessonId, "results"],
    queryFn: ({ signal }) => apiGet<LessonResults>(`/teacher/lessons/${lessonId}/results`, signal),
    enabled,
  });
}

export function useLesson(lessonId: number) {
  return useQuery({
    queryKey: [...LESSONS, lessonId],
    queryFn: ({ signal }) => apiGet<LessonDetail>(`/teacher/lessons/${lessonId}`, signal),
  });
}
