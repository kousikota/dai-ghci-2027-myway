import { useMyClasses } from "../../api/teacher";
import { Fold } from "./Fold";
import { countOf } from "./format";

/** The teacher's classes with their students' usernames, in a section that opens and closes. */
export function ClassList({ open = false }: { open?: boolean }) {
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
      <Fold title="Your classes" open={open}>
        <p>You have no classes yet.</p>
      </Fold>
    );
  }
  const students = classes.data.reduce((sum, c) => sum + c.students.length, 0);
  return (
    <Fold
      title="Your classes"
      note={`${countOf(classes.data.length, "class", "classes")}, ${countOf(students, "student")}`}
      open={open}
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
