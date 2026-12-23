import { useState, type FormEvent } from "react";

import { useStudentSignIn } from "../../api/auth";
import { Field } from "../../components/Field";
import { Gaja } from "../../components/illustrations";
import { BackToStart } from "./BackToStart";

// Grade 3-6, a section letter, then the roll number: 4A24, 6B17.
const USERNAME = /^[3-6][A-Za-z][1-9]\d{0,2}$/;

interface Errors {
  username?: string;
  password?: string;
}

function validate(username: string, password: string): Errors {
  const errors: Errors = {};
  if (!username.trim()) errors.username = "Enter your username.";
  else if (!USERNAME.test(username.trim()))
    errors.username = "Your username is your class and roll number, like 4A24.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

export function StudentSignIn() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const signIn = useStudentSignIn();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(username, password);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      signIn.mutate({ username: username.trim().toUpperCase(), password });
    }
  }

  return (
    <section className="page page-narrow">
      <BackToStart />
      <div className="panel panel-playful auth-card">
        <div className="greeting">
          <Gaja size={96} />
          <div className="greeting-text">
            <h1>Student sign in</h1>
            <p className="lead">Hello! Gaja is waiting on the trail. Type your username and password.</p>
          </div>
        </div>
        <form onSubmit={handleSubmit} noValidate className="form">
          <Field
            label="Username"
            hint="Your class and roll number, like 4A24"
            autoComplete="username"
            autoCapitalize="characters"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            error={errors.username}
          />
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          {signIn.isError && (
            <p role="alert" className="form-error">
              {signIn.error.message}
            </p>
          )}
          <button type="submit" className="btn btn-sun" disabled={signIn.isPending}>
            {signIn.isPending ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="help">Forgot your password? Ask your teacher.</p>
      </div>
    </section>
  );
}
