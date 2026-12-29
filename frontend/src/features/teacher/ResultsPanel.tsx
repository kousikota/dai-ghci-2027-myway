import {
  useLessonResults,
  type ClassResults,
  type LessonDetail,
  type PackQuestion,
  type SlipResult,
  type StudentResult,
} from "../../api/lessons";

type Slip = "a" | "b";
const SLIPS: Slip[] = ["a", "b"];

const SLIP_NAMES: Record<Slip, string> = {
  a: "Before you start",
  b: "When you finish",
};

type Feeling = NonNullable<SlipResult["feeling"]>;

/** The faces a student can choose under a slip, in the order they are shown. */
const FEELINGS: { value: Feeling; picture: string; word: string }[] = [
  { value: "easy", picture: "🙂", word: "Easy" },
  { value: "okay", picture: "😐", word: "Okay" },
  { value: "hard", picture: "🙁", word: "Hard" },
];

/** The same rule the server marks with: spaces around and capital letters do not matter. */
function sameAnswer(given: string, expected: string) {
  return given.trim().toLocaleLowerCase() === expected.trim().toLocaleLowerCase();
}

function studentName(student: StudentResult) {
  return student.display_name ?? student.username;
}

function slipOf(student: StudentResult, slip: Slip): SlipResult | null {
  return slip === "a" ? student.slip_a : student.slip_b;
}

/** Fewer than half right on the slip answered after the lesson. */
function mayNeedHelp(student: StudentResult) {
  const after = student.slip_b;
  return after !== null && after.correct * 2 < after.total;
}

/**
 * What the classes answered on the lesson's exit tickets. Teacher only: it shows the right
 * answers. Slip A is answered after reading the textbook page, slip B after one of the trails.
 */
export function ResultsPanel({ lesson }: { lesson: LessonDetail }) {
  const shared = lesson.published_to.length > 0;
  const results = useLessonResults(lesson.id, shared);
  if (!shared || !lesson.pack) return null;
  const questions = lesson.pack.exit_ticket;

  return (
    <section className="panel results-panel" aria-labelledby="results-title">
      <div className="results-head">
        <h2 id="results-title">Exit ticket results</h2>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => void results.refetch()}
          disabled={results.isFetching}
        >
          {results.isFetching ? "Checking…" : "Check for new answers"}
        </button>
      </div>
      <p className="results-help">
        Students answer “{SLIP_NAMES.a}” after reading the textbook page, and “{SLIP_NAMES.b}” after
        one of the trails. They are told it is not a test and never see these marks. Each slip also
        asks how it felt, with three faces; choosing one is optional.
      </p>
      {results.isPending ? (
        <p role="status">Loading the answers…</p>
      ) : results.isError ? (
        <p role="alert" className="form-error">
          {results.error.message}
        </p>
      ) : (
        results.data.classes.map((group) => (
          <ClassResultsView key={group.class_id} group={group} questions={questions} />
        ))
      )}
    </section>
  );
}

function ClassResultsView({
  group,
  questions,
}: {
  group: ClassResults;
  questions: Record<Slip, PackQuestion[]>;
}) {
  const titleId = `results-class-${group.class_id}`;
  const students = group.students;
  const answered = (slip: Slip) => students.filter((s) => slipOf(s, slip) !== null);
  const helpList = students.filter(mayNeedHelp);

  return (
    <section className="results-class" aria-labelledby={titleId}>
      <h3 id={titleId}>Class {group.label}</h3>
      {students.length === 0 ? (
        <p>There are no students in this class yet.</p>
      ) : (
        <>
          <ul className="results-counts">
            {SLIPS.map((slip) => (
              <li key={slip}>
                <strong>{SLIP_NAMES[slip]}:</strong> {answered(slip).length} of {students.length}{" "}
                answered
                <FeelingCounts results={answered(slip).map((s) => slipOf(s, slip)!)} />
              </li>
            ))}
          </ul>
          {helpList.length > 0 && (
            <p className="results-help-list">
              <strong>May need help:</strong> {helpList.map(studentName).join(", ")}
              <span className="results-help-why"> (fewer than half right after the lesson)</span>
            </p>
          )}
          <div className="results-questions">
            {SLIPS.map((slip) => (
              <QuestionSummary
                key={slip}
                slip={slip}
                questions={questions[slip]}
                answers={answered(slip).map((s) => slipOf(s, slip)!.answers)}
              />
            ))}
          </div>
          <StudentTable group={group} questions={questions} />
        </>
      )}
    </section>
  );
}

/** How many students chose each face on a slip. Nothing is shown until someone has chosen one. */
function FeelingCounts({ results }: { results: SlipResult[] }) {
  const chosen = results.filter((result) => result.feeling !== null);
  if (chosen.length === 0) return null;
  return (
    <span className="results-feelings">
      How it felt:{" "}
      {FEELINGS.map((face) => (
        <span key={face.value} className="results-feeling">
          <span aria-hidden="true">{face.picture} </span>
          {face.word} {chosen.filter((result) => result.feeling === face.value).length}
        </span>
      ))}
    </span>
  );
}

function QuestionSummary({
  slip,
  questions,
  answers,
}: {
  slip: Slip;
  questions: PackQuestion[];
  answers: string[][];
}) {
  return (
    <div className="results-slip">
      <h4>{SLIP_NAMES[slip]}</h4>
      <ol>
        {questions.map((question, index) => {
          const right = answers.filter((a) => sameAnswer(a[index] ?? "", question.answer)).length;
          return (
            <li key={index}>
              <span className="results-question">{question.q}</span>
              <span className="results-answer">Answer: {question.answer}</span>
              <span className="results-score">
                {answers.length === 0 ? "No answers yet" : `${right} of ${answers.length} right`}
              </span>
              {answers.length > 0 && (
                <span className="results-bar" aria-hidden="true">
                  <span style={{ width: `${(100 * right) / answers.length}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function StudentTable({
  group,
  questions,
}: {
  group: ClassResults;
  questions: Record<Slip, PackQuestion[]>;
}) {
  return (
    <div className="results-table-wrap">
      <table className="results-table">
        <caption>Each student's answers, class {group.label}</caption>
        <thead>
          <tr>
            <th scope="col">Student</th>
            {SLIPS.map((slip) => (
              <th key={slip} scope="col">
                {SLIP_NAMES[slip]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {group.students.map((student) => (
            <tr key={student.student_id}>
              <th scope="row">
                {studentName(student)}
                {mayNeedHelp(student) && <span className="results-flag"> · may need help</span>}
              </th>
              {SLIPS.map((slip) => (
                <td key={slip}>
                  <SlipCell result={slipOf(student, slip)} questions={questions[slip]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SlipCell({ result, questions }: { result: SlipResult | null; questions: PackQuestion[] }) {
  if (!result) return <span className="results-not-yet">Not yet</span>;
  const face = FEELINGS.find((f) => f.value === result.feeling);
  return (
    <>
      <strong>
        {result.correct} of {result.total} right
      </strong>
      <ol className="results-given">
        {result.answers.map((given, index) => {
          const expected = questions[index]?.answer;
          const right = expected !== undefined && sameAnswer(given, expected);
          return (
            <li key={index} className={right ? "is-right" : "is-wrong"}>
              <span aria-hidden="true">{right ? "✓" : "✗"} </span>
              {given}
              <span className="visually-hidden">{right ? " (right)" : " (not right)"}</span>
            </li>
          );
        })}
      </ol>
      {face && (
        <p className="results-felt">
          Felt: <span aria-hidden="true">{face.picture} </span>
          {face.word}
        </p>
      )}
    </>
  );
}
