import { useQuery } from "@tanstack/react-query";

import { apiGet } from "./client";
import type { Board } from "./lessons";

export interface StudentSummary {
  id: number;
  username: string;
  roll_number: number;
  /** Present only when the teacher has recorded parental consent. */
  display_name: string | null;
}

export interface ClassSummary {
  id: number;
  grade: number;
  section: string;
  board: Board;
  label: string;
  students: StudentSummary[];
}

export function useMyClasses() {
  return useQuery({
    queryKey: ["teacher", "classes"],
    queryFn: ({ signal }) => apiGet<ClassSummary[]>("/teacher/classes", signal),
  });
}
