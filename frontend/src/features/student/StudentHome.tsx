import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import type { StudentUser } from "../../api/auth";
import { useMyTopics, type TopicSummary } from "../../api/student";
import { Gaja, Hills } from "../../components/illustrations";
import { RoleArea } from "../auth/RoleArea";
import { SignOutButton } from "../auth/SignOutButton";
import { StudentSignIn } from "../auth/StudentSignIn";

/** Every student page: the sign-in form until a student is signed in, then the page. */
export function StudentShell({ children }: { children: (student: StudentUser) => ReactNode }) {
  return (
    <div className="area area-student">
      <RoleArea role="student" signIn={<StudentSignIn />}>
        {children}
      </RoleArea>
      <Hills />
    </div>
  );
}

export function StudentArea() {
  return <StudentShell>{(student) => <StudentHome student={student} />}</StudentShell>;
}

/** Exit-ticket slips still to answer for a topic: each topic has two. */
function slipsToDo(topic: TopicSummary) {
  return 2 - topic.answered.length;
}

function StudentHome({ student }: { student: StudentUser }) {
  const topics = useMyTopics();
  const toDo = (topics.data ?? []).reduce((sum, topic) => sum + slipsToDo(topic), 0);

  return (
    <section className="page">
      <div className="panel panel-playful greeting">
        <Gaja />
        <div className="greeting-text">
          <h1>Hello, {student.username}!</h1>
          <p className="class-badge">
            Class {student.grade}
            {student.section}
          </p>
        </div>
        {toDo > 0 && (
          <p className="todo-chip">
            <strong>To do:</strong> {toDo} exit {toDo === 1 ? "ticket" : "tickets"}
          </p>
        )}
        <SignOutButton />
      </div>

      <section className="trail" aria-labelledby="trail-title">
        <h2 id="trail-title">My trail</h2>
        {topics.isPending && <p role="status">Loading your lessons…</p>}
        {topics.isError && (
          <p role="alert" className="form-error">
            {topics.error.message}
          </p>
        )}
        {topics.data?.length === 0 && (
          <p className="trail-empty">
            Your lessons will appear here, like stops on a trail, when your teacher shares them.
          </p>
        )}
        {topics.data && topics.data.length > 0 && (
          <ol className="trail-stops">
            {/* Oldest first, so the newest lesson is the furthest stop on the trail. */}
            {[...topics.data].reverse().map((topic, index) => (
              <TrailStop key={topic.id} topic={topic} stop={index + 1} />
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}

function TrailStop({ topic, stop }: { topic: TopicSummary; stop: number }) {
  const finished = topic.answered.length === 2;
  const started = topic.answered.length > 0;
  return (
    <li className={`trail-stop${finished ? " trail-stop-done" : ""}`}>
      <Link to={`/student/topics/${topic.id}`} className="trail-stop-link">
        <span className="trail-stop-badge" aria-hidden="true">
          {finished ? "✓" : stop}
        </span>
        <span className="trail-stop-card">
          <span className="trail-stop-meta">
            Stop {stop} · {topic.subject_name}
          </span>
          <span className="trail-stop-title">{topic.title}</span>
          <span className="trail-stop-state">
            {finished ? "Finished" : started ? "Keep going" : "New"}
          </span>
        </span>
      </Link>
    </li>
  );
}
