import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiSend } from "./client";
import type { Language, Pathway } from "./lessons";

// What a student sees of a published lesson (a "topic"): never the answers, the teacher's
// notes, the pathway names or which symbol is which.

export type Slip = "a" | "b";
export type VersionKey = "explore" | "step_by_step" | "read_and_listen";
export const VERSION_KEYS: VersionKey[] = ["explore", "step_by_step", "read_and_listen"];

export interface TopicSummary {
  id: number;
  title: string;
  subject: string;
  subject_name: string;
  grade: number;
  language: Language;
  published_at: string;
  /** The exit-ticket slips this student has answered. */
  answered: Slip[];
  /** The chapter the lesson is a part of, and which part; null when it is not from a chapter. */
  chapter: string | null;
  chapter_part: number;
}

export interface StudentQuestion {
  q: string;
  hints: string[];
  lines: number | null;
  options: string[] | null;
}

/** A version's content as the teacher sees it, without the answers to its questions. */
export interface StudentPathway extends Omit<Pathway, "try_it"> {
  try_it?: StudentQuestion[] | null;
}

export interface StudentVersion {
  key: VersionKey;
  /** Named by the activity ("Step by step"), never by the child. */
  name: string;
  content: StudentPathway;
}

export interface Topic extends TopicSummary {
  board: string;
  versions: StudentVersion[];
  exit_ticket: Record<Slip, StudentQuestion[]>;
}

const TOPICS = ["student", "topics"] as const;

/** Topics published to the student's own class, newest first. */
export function useMyTopics() {
  return useQuery({
    queryKey: TOPICS,
    queryFn: ({ signal }) => apiGet<TopicSummary[]>("/student/topics", signal),
  });
}

export function useTopic(topicId: number) {
  return useQuery({
    queryKey: [...TOPICS, topicId],
    queryFn: ({ signal }) => apiGet<Topic>(`/student/topics/${topicId}`, signal),
  });
}

/** The three faces on a slip, for "How did this feel?". */
export type Feeling = "easy" | "okay" | "hard";

/** Send one exit-ticket slip. Each slip is answered once. Choosing a face is optional. */
export function useAnswerSlip(topicId: number, slip: Slip) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ answers, feeling }: { answers: string[]; feeling: Feeling | null }) =>
      apiSend<{ slip: Slip; submitted_at: string }>(
        "POST",
        `/student/topics/${topicId}/exit-tickets/${slip}`,
        { answers, feeling },
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TOPICS }),
  });
}
