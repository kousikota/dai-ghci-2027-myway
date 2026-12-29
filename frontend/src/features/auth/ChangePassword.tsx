import { useState, type FormEvent } from "react";

import { useChangePassword } from "../../api/auth";
import { Field } from "../../components/Field";

const MIN_LENGTH = 6;

/** In the account menu: the signed-in user changes their own password. Closed until asked for. */
export function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [problem, setProblem] = useState("");
  const change = useChangePassword();

  function submit(event: FormEvent) {
    event.preventDefault();
    change.reset();
    if (!current) return setProblem("Type your current password.");
    if (next.length < MIN_LENGTH) {
      return setProblem(`The new password needs at least ${MIN_LENGTH} characters.`);
    }
    setProblem("");
    change.mutate(
      { current_password: current, new_password: next },
      {
        onSuccess: () => {
          setCurrent("");
          setNext("");
        },
      },
    );
  }

  return (
    <details className="change-password">
      <summary>Change password</summary>
      <form className="form" onSubmit={submit} noValidate>
        <Field
          label="Current password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <Field
          label="New password"
          hint={`At least ${MIN_LENGTH} characters.`}
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        {problem && (
          <p role="alert" className="form-error">
            {problem}
          </p>
        )}
        {change.isError && (
          <p role="alert" className="form-error">
            {change.error.message}
          </p>
        )}
        {change.isSuccess && <p role="status">Your password is changed.</p>}
        <button type="submit" className="btn btn-quiet" disabled={change.isPending}>
          {change.isPending ? "Saving…" : "Save the new password"}
        </button>
      </form>
    </details>
  );
}
