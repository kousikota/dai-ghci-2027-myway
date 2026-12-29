import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiSend } from "./client";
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

const CLASSES = ["teacher", "classes"] as const;

export function useMyClasses() {
  return useQuery({
    queryKey: CLASSES,
    queryFn: ({ signal }) => apiGet<ClassSummary[]>("/teacher/classes", signal),
  });
}

export interface StudentCreated {
  student: StudentSummary;
  class_label: string;
  /** True when the section did not exist and was made for this student. */
  class_created: boolean;
}

/** Add a student to one of the teacher's classes. The username is made by the server. */
export function useAddStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { grade: number; section: string; roll_number: number; password: string }) =>
      apiSend<StudentCreated>("POST", "/teacher/students", body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLASSES }),
  });
}

/** Give one of the teacher's students a new password, for a child who forgot theirs. */
export function useSetStudentPassword() {
  return useMutation({
    mutationFn: ({ studentId, password }: { studentId: number; password: string }) =>
      apiSend<void>("PUT", `/teacher/students/${studentId}/password`, { password }),
  });
}
