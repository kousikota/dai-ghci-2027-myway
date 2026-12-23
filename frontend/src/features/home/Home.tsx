import { Link } from "react-router-dom";

import { BookIcon, FlagIcon } from "../../components/icons";
import { TrailScene } from "../../components/illustrations";

export function Home() {
  return (
    <section className="start">
      <TrailScene />
      <div className="start-content">
        <div className="signboard">
          <p className="signboard-tag">
            Classes 3 to 6 · English, <span lang="ta">தமிழ்</span>, <span lang="hi">हिन्दी</span>
          </p>
          <h1>
            One lesson.
            <br /> Three trails to learn it.
          </h1>
          <p>Your teacher turns today's lesson into three trails. Pick the one you like, or walk all three.</p>
        </div>
        <ul className="start-choices">
          <li>
            <Link to="/teacher" className="choice choice-teacher">
              <span className="choice-title">
                <BookIcon size={28} />I am a teacher
              </span>
              <span className="choice-hint">Sign in or create an account</span>
            </Link>
          </li>
          <li>
            <Link to="/student" className="choice choice-student">
              <span className="choice-title">
                <FlagIcon size={28} />I am a student
              </span>
              <span className="choice-hint">Use your class code, like 4A24</span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
