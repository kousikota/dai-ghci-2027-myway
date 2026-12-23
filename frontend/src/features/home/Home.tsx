import { Link } from "react-router-dom";

export function Home() {
  return (
    <section>
      <h1>Learn your way, grow your way</h1>
      <p>Choose how you are using MyWay today.</p>
      <ul className="choice-list">
        <li>
          <Link to="/teacher" className="choice">
            I am a teacher
          </Link>
        </li>
        <li>
          <Link to="/student" className="choice">
            I am a student
          </Link>
        </li>
      </ul>
    </section>
  );
}
