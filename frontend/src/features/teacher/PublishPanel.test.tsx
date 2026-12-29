import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { lessonDetail } from "../../test/lessons";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = {
  role: "teacher",
  id: 1,
  email: "teacher@myway.demo",
  display_name: "Demo Teacher",
};

const CLASSES = [
  { id: 1, grade: 4, section: "A", board: "NCERT", label: "4A", students: [] },
  { id: 2, grade: 4, section: "B", board: "NCERT", label: "4B", students: [] },
  { id: 3, grade: 4, section: "C", board: "Samacheer Kalvi", label: "4C", students: [] },
  { id: 4, grade: 6, section: "B", board: "NCERT", label: "6B", students: [] },
];

const READY = lessonDetail({ status: "generated" });

function published(...labels: [number, string][]) {
  return lessonDetail({
    status: "published",
    approved_at: "2026-12-26T10:00:00Z",
    published_to: labels.map(([class_id, label]) => ({
      class_id,
      label,
      published_at: "2026-12-26T10:00:00Z",
    })),
  });
}

function open(lesson: unknown, routes: Parameters<typeof mockApi>[0] = {}) {
  const fetchMock = mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, TEACHER],
    "GET /api/teacher/lessons/7": [200, lesson],
    "GET /api/teacher/lessons": [200, []],
    "GET /api/teacher/classes": [200, CLASSES],
    ...routes,
  });
  const view = renderWithProviders(<App />, { route: "/teacher/lessons/7" });
  return { fetchMock, ...view };
}

function panel() {
  return within(screen.getByRole("region", { name: /with your classes/ }));
}

describe("Publishing a lesson", () => {
  it("ticks the classes the lesson is for, and explains what publishing does", async () => {
    open(READY);

    const fourA = await screen.findByRole("checkbox", { name: /Class 4A/ });
    expect(fourA).toBeChecked();
    expect(panel().getByRole("checkbox", { name: /Class 4B/ })).toBeChecked();
    // A section on another board is offered, but not ticked.
    const fourC = panel().getByRole("checkbox", { name: /Class 4C/ });
    expect(fourC).not.toBeChecked();
    expect(fourC.closest("label")).toHaveTextContent("this lesson follows the NCERT book");
    // Other class numbers are not offered at all.
    expect(panel().queryByRole("checkbox", { name: /Class 6B/ })).not.toBeInTheDocument();
    expect(panel().getByText(/stop sharing it at any time/)).toBeInTheDocument();
  });

  it("publishes to the chosen classes and then shows where it is shared", async () => {
    const { fetchMock } = open(READY, {
      "POST /api/teacher/lessons/7/publish": (body) =>
        (body as { class_id: number }).class_id === 1
          ? [200, published([1, "4A"])]
          : [200, published([1, "4A"], [3, "4C"])],
    });

    await userEvent.click(await screen.findByRole("checkbox", { name: /Class 4B/ }));
    await userEvent.click(panel().getByRole("checkbox", { name: /Class 4C/ }));
    await userEvent.click(panel().getByRole("button", { name: "Publish" }));

    expect(
      await screen.findByRole("heading", { name: "Shared with your classes" }),
    ).toBeInTheDocument();
    expect(panel().getByText("Class 4A")).toBeInTheDocument();
    expect(panel().getByText("Class 4C")).toBeInTheDocument();
    expect(screen.getAllByText("Published").length).toBeGreaterThan(0);
    const sent = fetchMock.mock.calls
      .filter(([url]) => url === "/api/teacher/lessons/7/publish")
      .map(([, init]) => init?.body);
    expect(sent).toEqual([JSON.stringify({ class_id: 1 }), JSON.stringify({ class_id: 3 })]);
    // 4B is still offered.
    expect(panel().getByRole("checkbox", { name: /Class 4B/ })).not.toBeChecked();
  });

  it("asks for a class before publishing", async () => {
    const { fetchMock } = open(READY);

    await userEvent.click(await screen.findByRole("checkbox", { name: /Class 4A/ }));
    await userEvent.click(panel().getByRole("checkbox", { name: /Class 4B/ }));
    await userEvent.click(panel().getByRole("button", { name: "Publish" }));

    expect(panel().getByRole("alert")).toHaveTextContent("Choose at least one class.");
    expect(fetchMock).not.toHaveBeenCalledWith("/api/teacher/lessons/7/publish", expect.anything());
  });

  it("shows why the server refused", async () => {
    open(READY, {
      "POST /api/teacher/lessons/7/publish": [
        422,
        { detail: "Fix these before approving: the versions have different sections." },
      ],
    });

    await screen.findByRole("checkbox", { name: /Class 4A/ });
    await userEvent.click(panel().getByRole("button", { name: "Publish" }));

    expect(await panel().findByRole("alert")).toHaveTextContent("different sections");
  });

  it("offers nothing more once every class has it", async () => {
    open(published([1, "4A"], [2, "4B"], [3, "4C"]));

    await screen.findByRole("heading", { name: "Shared with your classes" });
    expect(panel().queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
  });

  it("says so when the teacher has no class of the lesson's class number", async () => {
    open(lessonDetail({ status: "generated", grade: 5 }));

    expect(
      await screen.findByText(/This lesson is for Class 5\. You have no Class 5 class/),
    ).toBeInTheDocument();
    expect(panel().queryByRole("checkbox")).not.toBeInTheDocument();
    expect(panel().queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
  });

  it("is not shown before the content is made", async () => {
    open(lessonDetail({ status: "draft", pack: null, report: null }));

    await screen.findByRole("heading", { name: "The content is not made yet" });
    expect(screen.queryByRole("region", { name: /with your classes/ })).not.toBeInTheDocument();
  });

  it("asks before it stops sharing, and can keep sharing", async () => {
    const { fetchMock } = open(published([1, "4A"], [3, "4C"]));

    await userEvent.click(
      await screen.findByRole("button", { name: "Stop sharing with class 4C" }),
    );

    expect(panel().getByText(/Stop sharing with class 4C\?/)).toHaveFocus();
    expect(panel().getByText(/answers are kept/)).toBeInTheDocument();
    await userEvent.click(panel().getByRole("button", { name: "Keep sharing" }));

    expect(panel().getByRole("button", { name: "Stop sharing with class 4C" })).toBeVisible();
    const deletes = fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE");
    expect(deletes).toEqual([]);
  });

  it("stops sharing with one class and keeps the others", async () => {
    const { fetchMock } = open(published([1, "4A"], [3, "4C"]), {
      "DELETE /api/teacher/lessons/7/publish/3": [200, published([1, "4A"])],
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Stop sharing with class 4C" }),
    );
    await userEvent.click(panel().getByRole("button", { name: "Yes, stop sharing with 4C" }));

    expect(await panel().findByRole("status")).toHaveTextContent(
      "Class 4C no longer sees this lesson. Their answers are kept.",
    );
    const shared = panel()
      .getAllByRole("listitem")
      .map((item) => item.querySelector("strong")?.textContent);
    expect(shared).toEqual(["Class 4A"]);
    // 4C can be given the lesson again, but is not ticked.
    expect(panel().getByRole("checkbox", { name: /Class 4C/ })).not.toBeChecked();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/lessons/7/publish/3",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("offers to share again once no class has it", async () => {
    open(published([1, "4A"]), {
      "DELETE /api/teacher/lessons/7/publish/1": [
        200,
        lessonDetail({ status: "approved", approved_at: "2026-12-26T10:00:00Z" }),
      ],
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Stop sharing with class 4A" }),
    );
    await userEvent.click(panel().getByRole("button", { name: "Yes, stop sharing with 4A" }));

    expect(
      await screen.findByRole("heading", { name: "Share with your classes" }),
    ).toBeInTheDocument();
    expect(panel().getByRole("status")).toHaveTextContent("Class 4A no longer sees this lesson.");
    expect(screen.queryByRole("heading", { name: "Exit ticket results" })).not.toBeInTheDocument();
  });

  it("shows why stopping failed", async () => {
    open(published([1, "4A"]), {
      "DELETE /api/teacher/lessons/7/publish/1": [
        404,
        { detail: "This lesson is not shared with class 4A." },
      ],
    });

    await userEvent.click(
      await screen.findByRole("button", { name: "Stop sharing with class 4A" }),
    );
    await userEvent.click(panel().getByRole("button", { name: "Yes, stop sharing with 4A" }));

    expect(await panel().findByRole("alert")).toHaveTextContent("not shared with class 4A");
  });

  it("has no accessibility problems", async () => {
    const { container } = open(READY);

    await screen.findByRole("checkbox", { name: /Class 4A/ });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("has no accessibility problems while asking to stop sharing", async () => {
    const { container } = open(published([1, "4A"]));

    await userEvent.click(
      await screen.findByRole("button", { name: "Stop sharing with class 4A" }),
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
