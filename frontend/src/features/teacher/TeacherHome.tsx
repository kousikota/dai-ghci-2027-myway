import { Link } from "react-router-dom";

import type { TeacherUser } from "../../api/auth";
import { useMyClasses } from "../../api/teacher";
import { UserFacts, UserMenu } from "../auth/UserMenu";
import { ClassList } from "./ClassList";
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
        <TeacherMenu teacher={teacher} />
      </div>

      <p className="lead">Start a lesson: choose a chapter, or upload a photo of a page.</p>
      <StartLesson />

      <ClassList />
      <LessonList />
    </section>
  );
}

/** Who is signed in, and the way to the page for adding students. */
export function TeacherMenu({ teacher }: { teacher: TeacherUser }) {
  const classes = useMyClasses();
  const facts: [string, string][] = [
    ["Name", teacher.display_name],
    ["Email", teacher.email],
  ];
  if (classes.data) {
    const students = classes.data.reduce((sum, c) => sum + c.students.length, 0);
    facts.push(["Classes", countOf(classes.data.length, "class", "classes")]);
    facts.push(["Students", countOf(students, "student")]);
  }
  return (
    <UserMenu title="Teacher">
      <UserFacts facts={facts} />
      <Link className="btn btn-primary user-menu-link" to="/teacher/students">
        Manage students
      </Link>
    </UserMenu>
  );
}
