import type { TeacherUser } from "../../api/auth";
import { useMyClasses } from "../../api/teacher";
import { Hills } from "../../components/illustrations";
import { RoleArea } from "../auth/RoleArea";
import { SignOutButton } from "../auth/SignOutButton";
import { TeacherSignIn } from "../auth/TeacherSignIn";

export function TeacherArea() {
  return (
    <div className="area area-teacher">
      <RoleArea role="teacher" signIn={<TeacherSignIn />}>
        {(teacher) => <TeacherHome teacher={teacher} />}
      </RoleArea>
      <Hills />
    </div>
  );
}

function TeacherHome({ teacher }: { teacher: TeacherUser }) {
  const classes = useMyClasses();

  return (
    <section className="page">
      <div className="page-title-row">
        <h1>Welcome, {teacher.display_name}</h1>
        <SignOutButton />
      </div>
      <h2>Your classes</h2>
      {classes.isPending && <p role="status">Loading your classes…</p>}
      {classes.isError && (
        <p role="alert" className="form-error">
          {classes.error.message}
        </p>
      )}
      {classes.isSuccess && classes.data.length === 0 && <p>You have no classes yet.</p>}
      {classes.isSuccess && (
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
      )}
    </section>
  );
}
