import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { useTeacherSignIn } from "../../api/auth";
import { Field } from "../../components/Field";
import { CameraIcon, PrinterIcon, SendIcon } from "../../components/icons";
import { BackToStart } from "./BackToStart";

interface Errors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): Errors {
  const errors: Errors = {};
  if (!email.trim()) errors.email = "Enter your email address.";
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Enter an email like name@school.in.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

export function TeacherSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const signIn = useTeacherSignIn();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(email, password);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      signIn.mutate({ email: email.trim(), password });
    }
  }

  return (
    <section className="page">
      <BackToStart />
      <div className="auth-layout">
        <div className="panel auth-card">
          <h1>Teacher sign in</h1>
          <p className="lead">Use the email and password your school gave you.</p>
          <form onSubmit={handleSubmit} noValidate className="form">
            <Field
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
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
            <button type="submit" className="btn btn-primary" disabled={signIn.isPending}>
              {signIn.isPending ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="help">
            New to MyWay? <Link to="/teacher/sign-up">Create a teacher account</Link>
          </p>
        </div>
        <aside className="auth-info" aria-labelledby="teacher-info-title">
          <h2 id="teacher-info-title">Three trails from one page</h2>
          <ul className="info-list">
            <li>
              <span className="info-icon info-icon-explore">
                <CameraIcon />
              </span>
              <p>
                <strong>Snap</strong> a textbook page or blackboard, or pick a chapter. Drafts arrive in
                about a minute.
              </p>
            </li>
            <li>
              <span className="info-icon info-icon-step">
                <PrinterIcon />
              </span>
              <p>
                <strong>Print</strong> look-alike handouts. Only a small corner symbol tells them apart.
              </p>
            </li>
            <li>
              <span className="info-icon info-icon-read">
                <SendIcon />
              </span>
              <p>
                <strong>Publish</strong> to your class. Students pick their own trail.
              </p>
            </li>
          </ul>
        </aside>
      </div>
    </section>
  );
}
