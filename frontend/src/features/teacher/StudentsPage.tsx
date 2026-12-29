import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  useAddStudent,
  useMyClasses,
  useSetStudentPassword,
  type StudentCreated,
} from "../../api/teacher";
import { Field } from "../../components/Field";
import { ArrowLeftIcon } from "../../components/icons";
import { SelectField } from "../../components/SelectField";
import { ClassList } from "./ClassList";
import { MIN_PASSWORD_LENGTH, suggestPassword } from "./passwords";
import { TeacherMenu } from "./TeacherHome";
import { TeacherShell } from "./TeacherShell";

const GRADES = [3, 4, 5, 6].map((grade) => ({ value: String(grade), label: `Class ${grade}` }));

export function StudentsPage() {
  return (
    <TeacherShell>
      {(teacher) => (
        <section className="page">
          <div className="page-title-row">
            <div>
              <Link to="/teacher" className="back-link">
                <ArrowLeftIcon size={20} />
                Back to your lessons
              </Link>
              <h1>Manage students</h1>
            </div>
            <TeacherMenu teacher={teacher} />
          </div>
          <AddStudent />
          <StudentPassword />
          <ClassList open />
        </section>
      )}
    </TeacherShell>
  );
}

function AddStudent() {
  const [grade, setGrade] = useState("");
  const [section, setSection] = useState("");
  const [roll, setRoll] = useState("");
  const [password, setPassword] = useState(suggestPassword);
  const [problem, setProblem] = useState("");
  const [added, setAdded] = useState<{ created: StudentCreated; password: string } | null>(null);
  const add = useAddStudent();

  const letter = section.trim().toUpperCase();
  const rollNumber = Number(roll);
  const complete = grade !== "" && /^[A-Z]$/.test(letter) && /^[1-9][0-9]{0,2}$/.test(roll.trim());
  const username = complete ? `${grade}${letter}${rollNumber}` : "";

  function submit(event: FormEvent) {
    event.preventDefault();
    setAdded(null);
    if (!grade) return setProblem("Choose the class.");
    if (!/^[A-Z]$/.test(letter)) return setProblem("The section is one letter, such as A.");
    if (!/^[1-9][0-9]{0,2}$/.test(roll.trim())) {
      return setProblem("The roll number is a number from 1 to 999.");
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setProblem(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    setProblem("");
    add.mutate(
      { grade: Number(grade), section: letter, roll_number: rollNumber, password },
      {
        onSuccess: (created) => {
          setAdded({ created, password });
          setRoll("");
          setPassword(suggestPassword());
        },
      },
    );
  }

  return (
    <section className="panel add-student" aria-labelledby="add-student-title">
      <h2 id="add-student-title">Add a student</h2>
      <p className="add-student-help">
        A student signs in with a username made from the class, section and roll number. No name is
        asked for.
      </p>
      <form className="form" onSubmit={submit} noValidate>
        <div className="add-student-fields">
          <SelectField
            label="Class"
            choices={GRADES}
            placeholder="Choose a class"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          />
          <Field
            label="Section"
            info="One letter. A new section is added for you."
            maxLength={1}
            value={section}
            onChange={(e) => setSection(e.target.value)}
          />
          <Field
            label="Roll number"
            info="From 1 to 999."
            inputMode="numeric"
            maxLength={3}
            value={roll}
            onChange={(e) => setRoll(e.target.value)}
          />
          <Field
            label="Password"
            info="At least 6 characters. Change the suggestion if you like."
            maxLength={128}
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <p className="add-student-username" role="status">
          {username ? (
            <>
              Username: <strong>{username}</strong>
            </>
          ) : (
            "The username appears here once the class, section and roll number are filled in."
          )}
        </p>
        {problem && (
          <p role="alert" className="form-error">
            {problem}
          </p>
        )}
        {add.isError && (
          <p role="alert" className="form-error">
            {add.error.message}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={add.isPending}>
          {add.isPending ? "Adding…" : "Add the student"}
        </button>
      </form>
      {added && (
        <div className="add-student-done" role="status">
          <h3>Student {added.created.student.username} is added</h3>
          <p>
            {added.created.class_created
              ? `Class ${added.created.class_label} is new and was added too.`
              : `They are in Class ${added.created.class_label}.`}{" "}
            Give the child these two things to sign in:
          </p>
          <dl className="user-facts">
            <div>
              <dt>Username</dt>
              <dd>{added.created.student.username}</dd>
            </div>
            <div>
              <dt>Password</dt>
              <dd>{added.password}</dd>
            </div>
          </dl>
          <p>Note the password now. It is not shown again.</p>
        </div>
      )}
    </section>
  );
}

/** For a child who forgot theirs: choose the class, then the student, and set a new password. */
function StudentPassword() {
  const classes = useMyClasses();
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState(suggestPassword);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState<{ username: string; password: string } | null>(null);
  const save = useSetStudentPassword();

  const withStudents = (classes.data ?? []).filter((c) => c.students.length > 0);
  const students = withStudents.find((c) => String(c.id) === classId)?.students ?? [];
  const student = students.find((s) => String(s.id) === studentId);

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(null);
    save.reset();
    if (!classId) return setProblem("Choose the class.");
    if (!student) return setProblem("Choose the student.");
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setProblem(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    setProblem("");
    save.mutate(
      { studentId: student.id, password },
      {
        onSuccess: () => {
          setSaved({ username: student.username, password });
          setStudentId("");
          setPassword(suggestPassword());
        },
      },
    );
  }

  return (
    <section className="panel add-student section-gap" aria-labelledby="student-password-title">
      <h2 id="student-password-title">Change a student's password</h2>
      <p className="add-student-help">
        For a child who has forgotten theirs. The old password stops working straight away.
      </p>
      <form className="form" onSubmit={submit} noValidate>
        <div className="add-student-fields">
          <SelectField
            label="Student's class"
            choices={withStudents.map((c) => ({ value: String(c.id), label: `Class ${c.label}` }))}
            placeholder="Choose a class"
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setStudentId("");
            }}
          />
          <SelectField
            label="Student"
            choices={students.map((s) => ({
              value: String(s.id),
              label: s.display_name ? `${s.username} · ${s.display_name}` : s.username,
            }))}
            placeholder={classId ? "Choose a student" : "Choose a class first"}
            disabled={!classId}
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          />
          <Field
            label="New password"
            info="At least 6 characters. Change the suggestion if you like."
            maxLength={128}
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {problem && (
          <p role="alert" className="form-error">
            {problem}
          </p>
        )}
        {save.isError && (
          <p role="alert" className="form-error">
            {save.error.message}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Change the password"}
        </button>
      </form>
      {saved && (
        <div className="add-student-done" role="status">
          <h3>The password for {saved.username} is changed</h3>
          <dl className="user-facts">
            <div>
              <dt>Username</dt>
              <dd>{saved.username}</dd>
            </div>
            <div>
              <dt>New password</dt>
              <dd>{saved.password}</dd>
            </div>
          </dl>
          <p>Note the password now. It is not shown again.</p>
        </div>
      )}
    </section>
  );
}
