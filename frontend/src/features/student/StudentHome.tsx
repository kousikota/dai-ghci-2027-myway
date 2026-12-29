import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import type { StudentUser } from "../../api/auth";
import { useMyTopics, type TopicSummary } from "../../api/student";
import { Gaja, Hills } from "../../components/illustrations";
import { TabPanel, Tabs } from "../../components/Tabs";
import { RoleArea } from "../auth/RoleArea";
import { UserFacts, UserMenu } from "../auth/UserMenu";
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

type State = "new" | "going" | "finished";
const STATES: State[] = ["new", "going", "finished"];
const STATE_NAMES: Record<State, string> = {
  new: "New",
  going: "In progress",
  finished: "Finished",
};
const STATE_EMPTY: Record<State, string> = {
  new: "No new lessons just now.",
  going: "No lessons in progress. Start a new one!",
  finished: "No finished lessons yet. Answer both sets of questions to finish a lesson.",
};

/** A lesson is finished once both of its slips are answered. */
function stateOf(topic: TopicSummary): State {
  if (topic.answered.length >= 2) return "finished";
  return topic.answered.length > 0 ? "going" : "new";
}

/** The lesson's own name inside its chapter: "Groups and tens" for "Equal Groups: Groups and tens". */
function lessonName(topic: TopicSummary) {
  const lead = topic.chapter ? `${topic.chapter}: ` : "";
  return lead && topic.title.startsWith(lead) ? topic.title.slice(lead.length) : topic.title;
}

interface ChapterGroup {
  name: string;
  lessons: TopicSummary[];
  /** Of all the chapter's lessons shared with the class, finished or not. */
  finished: number;
  total: number;
}

interface SubjectGroup {
  subject: string;
  name: string;
  chapters: ChapterGroup[];
}

/**
 * The lessons in one state, by subject, then by chapter, with each chapter's parts in book order.
 * A chapter's count is of all its lessons, whatever their state.
 */
function grouped(topics: TopicSummary[], state: State): SubjectGroup[] {
  const subjects = new Map<string, SubjectGroup>();
  // Oldest first, so subjects and chapters stay where they first appeared as lessons are added.
  for (const topic of [...topics].reverse()) {
    let subject = subjects.get(topic.subject);
    if (!subject) {
      subject = { subject: topic.subject, name: topic.subject_name, chapters: [] };
      subjects.set(topic.subject, subject);
    }
    const name = topic.chapter ?? topic.title;
    let chapter = subject.chapters.find((c) => c.name === name);
    if (!chapter) {
      chapter = { name, lessons: [], finished: 0, total: 0 };
      subject.chapters.push(chapter);
    }
    chapter.total += 1;
    if (stateOf(topic) === "finished") chapter.finished += 1;
    if (stateOf(topic) === state) chapter.lessons.push(topic);
  }
  const groups = [...subjects.values()].sort((x, y) => x.name.localeCompare(y.name));
  for (const subject of groups) {
    subject.chapters = subject.chapters.filter((chapter) => chapter.lessons.length > 0);
    for (const chapter of subject.chapters) {
      chapter.lessons.sort((x, y) => x.chapter_part - y.chapter_part || x.id - y.id);
    }
  }
  return groups.filter((subject) => subject.chapters.length > 0);
}

function StudentHome({ student }: { student: StudentUser }) {
  const topics = useMyTopics();
  const all = topics.data ?? [];
  const toDo = all.reduce((sum, topic) => sum + slipsToDo(topic), 0);
  const count = (state: State) => all.filter((topic) => stateOf(topic) === state).length;
  const finished = count("finished");
  // Until the student picks one, show the first state that has lessons: new, then in progress.
  const [picked, setPicked] = useState<State | null>(null);
  const shown = picked ?? STATES.find((state) => count(state) > 0) ?? "new";
  const groups = grouped(all, shown);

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
        <UserMenu title="Student">
          <UserFacts
            facts={[
              ["Username", student.username],
              ["Class", String(student.grade)],
              ["Section", student.section],
              ["Roll number", String(student.roll_number)],
            ]}
          />
        </UserMenu>
      </div>

      {all.length > 0 && (
        <section className="panel progress-panel" aria-labelledby="progress-title">
          <h2 id="progress-title">My progress</h2>
          <progress
            className="progress-bar"
            max={all.length}
            value={finished}
            aria-label="Lessons finished"
          />
          <p className="progress-words">
            <strong>
              {finished} of {all.length}
            </strong>{" "}
            {all.length === 1 ? "lesson" : "lessons"} finished
          </p>
        </section>
      )}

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
        {all.length > 0 && (
          <>
            <Tabs
              label="Lessons"
              idBase="trail"
              className="tabs trail-tabs"
              tabs={STATES.map((state) => ({
                key: state,
                label: (
                  <>
                    {STATE_NAMES[state]} <span className="trail-tab-count">({count(state)})</span>
                  </>
                ),
              }))}
              selected={shown}
              onSelect={setPicked}
            />
            <TabPanel idBase="trail" selected={shown} className="trail-panel">
              {groups.length === 0 ? (
                <p className="trail-empty">{STATE_EMPTY[shown]}</p>
              ) : (
                <Subjects groups={groups} idBase={`trail-${shown}`} />
              )}
            </TabPanel>
          </>
        )}
      </section>
    </section>
  );
}

/** Lessons under their subject, then their chapter. */
function Subjects({ groups, idBase }: { groups: SubjectGroup[]; idBase: string }) {
  return (
    <>
      {groups.map((subject) => (
        <section
          key={subject.subject}
          className="trail-subject"
          aria-labelledby={`${idBase}-${subject.subject}`}
        >
          <h3 id={`${idBase}-${subject.subject}`}>{subject.name}</h3>
          <div className="trail-chapters">
            {subject.chapters.map((chapter) => (
              <div key={chapter.name} className="trail-chapter">
                <div className="trail-chapter-head">
                  <h4>{chapter.name}</h4>
                  <p className="trail-chapter-count">
                    {chapter.finished} of {chapter.total} finished
                  </p>
                </div>
                <ul className="trail-lessons">
                  {chapter.lessons.map((topic) => (
                    <LessonRow key={topic.id} topic={topic} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function LessonRow({ topic }: { topic: TopicSummary }) {
  const state = stateOf(topic);
  return (
    <li>
      <Link to={`/student/topics/${topic.id}`} className={`trail-lesson state-${state}`}>
        <span className="trail-lesson-mark" aria-hidden="true">
          {state === "finished" ? "✓" : "→"}
        </span>
        <span className="trail-lesson-name" lang={topic.language}>
          {lessonName(topic)}
        </span>
        <span className="trail-lesson-state">{STATE_NAMES[state]}</span>
      </Link>
    </li>
  );
}
