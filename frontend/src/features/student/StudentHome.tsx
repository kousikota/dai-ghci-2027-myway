import type { StudentUser } from "../../api/auth";
import { Gaja, Hills } from "../../components/illustrations";
import { RoleArea } from "../auth/RoleArea";
import { SignOutButton } from "../auth/SignOutButton";
import { StudentSignIn } from "../auth/StudentSignIn";

export function StudentArea() {
  return (
    <div className="area area-student">
      <RoleArea role="student" signIn={<StudentSignIn />}>
        {(student) => <StudentHome student={student} />}
      </RoleArea>
      <Hills />
    </div>
  );
}

function StudentHome({ student }: { student: StudentUser }) {
  return (
    <section className="page">
      <div className="panel panel-playful greeting">
        <Gaja />
        <div className="greeting-text">
          <h1>Hello, {student.username}</h1>
          <p className="class-badge">
            Class {student.grade}
            {student.section}
          </p>
        </div>
        <SignOutButton />
      </div>
      <p className="lead">Your lessons will appear here, like stops on a trail, when your teacher shares them.</p>
    </section>
  );
}
