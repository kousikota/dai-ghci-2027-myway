import { useLocation } from "react-router-dom";

import type { TeacherUser } from "../../api/auth";
import { useMyClasses } from "../../api/teacher";
import { UserFacts, UserMenu } from "../auth/UserMenu";
import { ClassList } from "./ClassList";
import { countOf } from "./format";
import { LessonList } from "./LessonList";
import { StartLesson } from "./StartLesson";
import { homeView, type HomeView } from "./homeView";
import { TeacherFrame } from "./TeacherRail";
import { TeacherShell } from "./TeacherShell";

export function TeacherArea() {
  return <TeacherShell>{(teacher) => <TeacherHome teacher={teacher} />}</TeacherShell>;
}

const TITLES: Record<HomeView, string> = {
  start: "",
  lessons: "Recent lessons",
  classes: "Your classes",
};

/** The teacher's home: one of three parts at a time, chosen from the icons on the left. */
function TeacherHome({ teacher }: { teacher: TeacherUser }) {
  const view = homeView(useLocation().search);
  return (
    <TeacherFrame>
      <section className="page">
        <div className="page-title-row">
          <h1>{view === "start" ? `Welcome, ${teacher.display_name}` : TITLES[view]}</h1>
          <TeacherMenu teacher={teacher} />
        </div>
        {view === "start" && (
          <>
            <p className="lead">Start a lesson: choose a chapter, or upload a photo of a page.</p>
            <StartLesson />
          </>
        )}
        {view === "lessons" && <LessonList />}
        {view === "classes" && <ClassList bare />}
      </section>
    </TeacherFrame>
  );
}

/** Who is signed in. The way to "Manage students" is on the strip of icons. */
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
    </UserMenu>
  );
}
