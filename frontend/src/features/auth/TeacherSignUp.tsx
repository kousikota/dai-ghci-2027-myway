import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { Field } from "../../components/Field";
import { Hills } from "../../components/illustrations";
import { BackToStart } from "./BackToStart";

// A preview of teacher sign-up. It checks what the teacher types but does not create an account
// yet: the prototype signs in with the seeded demo accounts. Creating accounts, classes and
// students comes in a later phase (docs/implementation-plan.md, task 1.6).

const MIN_PASSWORD = 8;

interface Values {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

type Errors = Partial<Record<keyof Values, string>>;

function validate({ name, email, password, confirm }: Values): Errors {
  const errors: Errors = {};
  if (!name.trim()) errors.name = "Enter your name.";
  if (!email.trim()) errors.email = "Enter your email address.";
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Enter an email like name@school.in.";
  if (!password) errors.password = "Choose a password.";
  else if (password.length < MIN_PASSWORD)
    errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  if (password && confirm !== password) errors.confirm = "The two passwords do not match.";
  return errors;
}

export function TeacherSignUpPage() {
  const [values, setValues] = useState<Values>({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);

  function update(key: keyof Values) {
    return (event: { target: { value: string } }) => setValues({ ...values, [key]: event.target.value });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    setSubmitted(Object.keys(found).length === 0);
  }

  return (
    <div className="area area-teacher">
      <section className="page page-narrow">
        <BackToStart />
        <div className="panel auth-card">
          <h1>Create a teacher account</h1>
          <p className="notice">
            <strong>Preview:</strong> sign-up is not open yet, so no account is created. For the demo,{" "}
            <Link to="/teacher">sign in</Link> with the demo teacher account.
          </p>
          {submitted ? (
            <div role="status" className="success">
              <h2>Thank you, {values.name.trim()}</h2>
              <p>
                Your details look right. Teacher sign-up opens in a later version of MyWay. Until then,
                please <Link to="/teacher">sign in with the demo account</Link>.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="form">
              <Field
                label="Your name"
                autoComplete="name"
                value={values.name}
                onChange={update("name")}
                error={errors.name}
              />
              <Field
                label="School email"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={update("email")}
                error={errors.email}
              />
              <Field
                label="Password"
                hint={`At least ${MIN_PASSWORD} characters`}
                type="password"
                autoComplete="new-password"
                value={values.password}
                onChange={update("password")}
                error={errors.password}
              />
              <Field
                label="Type the password again"
                type="password"
                autoComplete="new-password"
                value={values.confirm}
                onChange={update("confirm")}
                error={errors.confirm}
              />
              <button type="submit" className="btn btn-primary">
                Create account
              </button>
            </form>
          )}
          <p className="help">
            Already have an account? <Link to="/teacher">Sign in</Link>
          </p>
        </div>
      </section>
      <Hills />
    </div>
  );
}
