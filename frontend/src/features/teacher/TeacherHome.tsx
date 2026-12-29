import type { TeacherUser } from "../../api/auth";
import { useMyClasses } from "../../api/teacher";
import { SignOutButton } from "../auth/SignOutButton";
import { Fold } from "./Fold";
import { countOf } from "./format";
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

      <ClassList />
      <LessonList />
    </section>
  );
}

function ClassList() {
  const classes = useMyClasses();

  if (classes.isPending) {
    return (
      <Fold title="Your classes" open>
        <p role="status">Loading your classes…</p>
      </Fold>
    );
  }
  if (classes.isError) {
    return (
      <Fold title="Your classes" open>
        <p role="alert" className="form-error">
          {classes.error.message}
        </p>
      </Fold>
    );
  }
  if (classes.data.length === 0) {
    return (
      <Fold title="Your classes">
        <p>You have no classes yet.</p>
      </Fold>
    );
  }
  const students = classes.data.reduce((sum, c) => sum + c.students.length, 0);
  return (
    <Fold
      title="Your classes"
      note={`${countOf(classes.data.length, "class", "classes")}, ${countOf(students, "student")}`}
    >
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
    </Fold>
  );
}
