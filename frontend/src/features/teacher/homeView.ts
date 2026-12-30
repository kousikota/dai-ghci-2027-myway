export type HomeView = "start" | "lessons" | "classes";

/** Which part of the teacher's home the address asks for. */
export function homeView(search: string): HomeView {
  const view = new URLSearchParams(search).get("view");
  return view === "lessons" || view === "classes" ? view : "start";
}
