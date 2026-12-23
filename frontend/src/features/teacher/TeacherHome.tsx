import type { TeacherUser } from "../../api/auth";
import { useMyClasses } from "../../api/teacher";
import { RoleArea } from "../auth/RoleArea";
import { SignOutButton } from "../auth/SignOutButton";
import { TeacherSignIn } from "../auth/TeacherSignIn";

export function TeacherArea() {
  return (
    <RoleArea role="teacher" signIn={<TeacherSignIn />}>
      {(teacher) => <TeacherHome teacher={teacher} />}
    </RoleArea>
  );
}

function TeacherHome({ teacher }: { teacher: TeacherUser }) {
  const classes = useMyClasses();

  return (
    <section>
      <h1>Welcome, {teacher.display_name}</h1>
      <h2>Your classes</h2>
      {classes.isPending && <p role="status">Loading your classes…</p>}
      {classes.isError && (
        <p role="alert" className="form-error">
          {classes.error.message}
        </p>
      )}
      {classes.isSuccess && classes.data.length === 0 && <p>You have no classes yet.</p>}
      {classes.isSuccess &&
        classes.data.map((schoolClass) => (
          <div key={schoolClass.id} className="card">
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
      <SignOutButton />
    </section>
  );
}
