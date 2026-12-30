import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import { BookIcon, PlusIcon, UserPlusIcon, UsersIcon } from "../../components/icons";
import { homeView } from "./homeView";

const ITEMS: { to: string; label: string; icon: ReactNode }[] = [
  { to: "/teacher", label: "Make a new lesson", icon: <PlusIcon size={26} /> },
  { to: "/teacher?view=lessons", label: "Recent lessons", icon: <BookIcon size={26} /> },
  { to: "/teacher?view=classes", label: "Your classes", icon: <UsersIcon size={26} /> },
  { to: "/teacher/students", label: "Manage students", icon: <UserPlusIcon size={26} /> },
];

/**
 * The teacher's pages, with a narrow strip of icons down the left to move between them. Each
 * icon says what it is on hover or focus, and the one for the page on screen is marked.
 */
export function TeacherFrame({ children }: { children: ReactNode }) {
  const location = useLocation();
  const here =
    location.pathname === "/teacher"
      ? `/teacher${homeView(location.search) === "start" ? "" : `?view=${homeView(location.search)}`}`
      : location.pathname;
  return (
    <div className="teacher-frame">
      <nav className="teacher-rail" aria-label="Teacher pages">
        <ul>
          {ITEMS.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="rail-link"
                aria-label={item.label}
                aria-current={item.to === here ? "page" : undefined}
              >
                {item.icon}
                <span className="rail-tip" aria-hidden="true">
                  {item.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="teacher-main">{children}</div>
    </div>
  );
}
