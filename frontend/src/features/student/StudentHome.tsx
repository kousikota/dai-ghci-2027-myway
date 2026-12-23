import type { StudentUser } from "../../api/auth";
import { RoleArea } from "../auth/RoleArea";
import { SignOutButton } from "../auth/SignOutButton";
import { StudentSignIn } from "../auth/StudentSignIn";

export function StudentArea() {
  return (
    <RoleArea role="student" signIn={<StudentSignIn />}>
      {(student) => <StudentHome student={student} />}
    </RoleArea>
  );
}

function StudentHome({ student }: { student: StudentUser }) {
  return (
    <section>
      <h1>Hello, {student.username}</h1>
      <p>
        Class {student.grade}
        {student.section}
      </p>
      <p>Your topics will appear here when your teacher shares them.</p>
      <SignOutButton />
    </section>
  );
}
