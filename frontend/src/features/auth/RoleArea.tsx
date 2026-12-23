import type { ReactNode } from "react";

import { useCurrentUser, type CurrentUser } from "../../api/auth";
import { SignOutButton } from "./SignOutButton";

interface RoleAreaProps<R extends CurrentUser["role"]> {
  role: R;
  signIn: ReactNode;
  children: (user: Extract<CurrentUser, { role: R }>) => ReactNode;
}

/**
 * Shows the sign-in form when nobody is signed in, the page when the right kind of user is
 * signed in, and a short notice when the other kind is (for example a student on a teacher page).
 */
export function RoleArea<R extends CurrentUser["role"]>({ role, signIn, children }: RoleAreaProps<R>) {
  const me = useCurrentUser();

  if (me.isPending) {
    return (
      <p role="status" className="page">
        Loading…
      </p>
    );
  }
  if (me.isError) {
    return (
      <p role="alert" className="page form-error">
        {me.error.message}
      </p>
    );
  }
  if (me.data === null) return <>{signIn}</>;
  if (me.data.role !== role) {
    const signedInAs = me.data.role === "teacher" ? "a teacher" : "a student";
    return (
      <section className="page page-narrow">
        <div className="panel">
          <h1>You are signed in as {signedInAs}</h1>
          <p>Sign out first to use this page.</p>
          <SignOutButton />
        </div>
      </section>
    );
  }
  return <>{children(me.data as Extract<CurrentUser, { role: R }>)}</>;
}
