import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiGet, apiSend } from "./client";

export interface TeacherUser {
  role: "teacher";
  id: number;
  email: string;
  display_name: string;
}

export interface StudentUser {
  role: "student";
  id: number;
  username: string;
  grade: number;
  section: string;
}

export type CurrentUser = TeacherUser | StudentUser;

const ME = ["me"] as const;

/** The signed-in user, or null when nobody is signed in on this device. */
export function useCurrentUser() {
  return useQuery({
    queryKey: ME,
    queryFn: async ({ signal }) => {
      try {
        return await apiGet<CurrentUser>("/auth/me", signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
}

export function useTeacherSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      apiSend<CurrentUser>("POST", "/auth/teacher/login", body),
    onSuccess: (user) => queryClient.setQueryData(ME, user),
  });
}

export function useStudentSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { username: string; password: string }) =>
      apiSend<CurrentUser>("POST", "/auth/student/login", body),
    onSuccess: (user) => queryClient.setQueryData(ME, user),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend<void>("POST", "/auth/logout"),
    onSuccess: () => {
      // Mark the user signed out (screens watching "me" switch to the sign-in form), then drop
      // everything else cached for that user. clear() would detach the "me" watchers instead.
      queryClient.setQueryData(ME, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] });
    },
  });
}
