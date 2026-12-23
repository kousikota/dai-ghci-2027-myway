import { Link, Route, Routes } from "react-router-dom";

import { ApiStatus } from "./components/ApiStatus";
import { Home } from "./features/home/Home";
import { StudentArea } from "./features/student/StudentHome";
import { TeacherArea } from "./features/teacher/TeacherHome";

export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          MyWay
        </Link>
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/teacher" element={<TeacherArea />} />
          <Route path="/student" element={<StudentArea />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="app-footer">
        <ApiStatus />
      </footer>
    </div>
  );
}

function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to the start page</Link>
      </p>
    </section>
  );
}
