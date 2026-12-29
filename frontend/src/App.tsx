import { Link, Route, Routes } from "react-router-dom";

import { ApiStatus } from "./components/ApiStatus";
import { Logo } from "./components/Logo";
import { StudentsPage } from "./features/teacher/StudentsPage";
import { TeacherSignUpPage } from "./features/auth/TeacherSignUp";
import { Home } from "./features/home/Home";
import { StudentArea } from "./features/student/StudentHome";
import { ExitTicketPage, TopicPage, TrailPage } from "./features/student/TopicPages";
import { LessonPage } from "./features/teacher/LessonPages";
import { TeacherArea } from "./features/teacher/TeacherHome";

export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          <Logo />
        </Link>
      </header>
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/teacher" element={<TeacherArea />} />
          <Route path="/teacher/sign-up" element={<TeacherSignUpPage />} />
          <Route path="/teacher/students" element={<StudentsPage />} />
          <Route path="/teacher/lessons/:lessonId" element={<LessonPage />} />
          <Route path="/student" element={<StudentArea />} />
          <Route path="/student/topics/:topicId" element={<TopicPage />} />
          <Route path="/student/topics/:topicId/trails/:version" element={<TrailPage />} />
          <Route path="/student/topics/:topicId/exit/:slip" element={<ExitTicketPage />} />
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
    <section className="page page-narrow">
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to the start page</Link>
      </p>
    </section>
  );
}
