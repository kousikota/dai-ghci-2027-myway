import type { TeacherUser } from "../../api/auth";
import { useMyClasses } from "../../api/teacher";
import { SignOutButton } from "../auth/SignOutButton";
import { LessonList } from "./LessonList";
import { StartLesson } from "./StartLesson";
import { TeacherShell } from "./TeacherShell";

export function TeacherArea() {
  return <TeacherShell>{(teacher) => <TeacherHome teacher={teacher} />}</TeacherShell>;
}

function TeacherHome({ teacher }: { teacher: TeacherUser }) {
  return (
    <section className="page">
      <div className="page-title-row">
        <h1>Welcome, {teacher.display_name}</h1>
        <SignOutButton />
      </div>

      <p className="lead">Start a lesson: choose a chapter, or upload a photo of a page.</p>
      <StartLesson />

      <h2 className="section-gap">Recent lessons</h2>
      <LessonList />

      <h2 className="section-gap">Your classes</h2>
      <ClassList />
    </section>
  );
}

function ClassList() {
  const classes = useMyClasses();

  if (classes.isPending) return <p role="status">Loading your classes…</p>;
  if (classes.isError) {
    return (
      <p role="alert" className="form-error">
        {classes.error.message}
      </p>
    );
  }
  if (classes.data.length === 0) return <p>You have no classes yet.</p>;
  return (
    <div className="card-grid">
      {classes.data.map((schoolClass) => (
        <div key={schoolClass.id} className="panel card">
          <h3>Class {schoolClass.label}</h3>
          {schoolClass.students.length === 0 ? (
            <p>No students yet.</p>
          ) : (
            <ul>
              {schoolClass.students.map((student) => (
                <li key={student.id}>
                  <strong>{student.username}</strong>
                  {student.display_name && <> · {student.display_name}</>}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
