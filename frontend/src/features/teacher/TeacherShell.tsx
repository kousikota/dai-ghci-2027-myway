import type { ReactNode } from "react";

import type { TeacherUser } from "../../api/auth";
import { Hills } from "../../components/illustrations";
import { RoleArea } from "../auth/RoleArea";
import { TeacherSignIn } from "../auth/TeacherSignIn";

/** Every teacher page: the sign-in form until a teacher is signed in, then the page. */
export function TeacherShell({ children }: { children: (teacher: TeacherUser) => ReactNode }) {
  return (
    <div className="area area-teacher">
      <RoleArea role="teacher" signIn={<TeacherSignIn />}>
        {children}
      </RoleArea>
      <Hills />
    </div>
  );
}
