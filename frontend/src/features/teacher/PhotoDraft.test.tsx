import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { App } from "../../App";
import { lessonDetail } from "../../test/lessons";
import { SIGNED_OUT, axeViolations, mockApi, renderWithProviders } from "../../test/render";

const TEACHER = { role: "teacher", id: 1, email: "teacher@myway.demo", display_name: "Demo Teacher" };

const PHOTO_DRAFT = lessonDetail({
  title: "Untitled lesson",
  source: "image",
  status: "draft",
  chapter_id: null,
  has_image: true,
  source_text: "Plants need water, air and sunlight to grow.",
  source_unsure: ["the last line was too blurred to read"],
  pack: null,
  report: null,
});

function openDraft(routes: Parameters<typeof mockApi>[0] = {}) {
  const fetchMock = mockApi({
    ...SIGNED_OUT,
    "GET /api/auth/me": [200, TEACHER],
    "GET /api/teacher/lessons/7": [200, PHOTO_DRAFT],
    "GET /api/teacher/lessons": [200, []],
    ...routes,
  });
  const view = renderWithProviders(<App />, { route: "/teacher/lessons/7" });
  return { fetchMock, ...view };
}

describe("A lesson from a photo, before its content is made", () => {
  it("shows the photo beside the text read from it, and the parts to check", async () => {
    openDraft();

    expect(
      await screen.findByRole("heading", { name: "Check the text from your photo" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Check the text")).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("img", { name: "The photo you uploaded" })).toHaveAttribute(
      "src",
      "/api/teacher/lessons/7/image",
    );
    expect(screen.getByLabelText("Text from the photo")).toHaveValue(
      "Plants need water, air and sunlight to grow.",
    );
    expect(screen.getByText("the last line was too blurred to read")).toBeInTheDocument();
    // An untitled lesson asks for a title rather than offering "Untitled lesson".
    expect(screen.getByLabelText("Lesson title")).toHaveValue("");
  });

  it("asks for a title before making anything", async () => {
    const { fetchMock } = openDraft();

    await userEvent.click(await screen.findByRole("button", { name: "Make the content" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Give the lesson a title");
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/teacher/lessons/7",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(fetchMock).not.toHaveBeenCalledWith("/api/teacher/lessons/7/generate", expect.anything());
  });

  it("saves the corrections, then makes the content", async () => {
    const corrected = {
      ...PHOTO_DRAFT,
      title: "Plants",
      source_text: "Plants need water and sunlight.",
    };
    const { fetchMock } = openDraft({
      "PATCH /api/teacher/lessons/7": [200, corrected],
      "POST /api/teacher/lessons/7/generate": [200, lessonDetail({ title: "Plants" })],
    });

    await userEvent.type(await screen.findByLabelText("Lesson title"), "Plants");
    const text = screen.getByLabelText("Text from the photo");
    await userEvent.clear(text);
    await userEvent.type(text, "Plants need water and sunlight.");
    await userEvent.click(screen.getByRole("button", { name: "Make the content" }));

    expect(await screen.findByRole("tablist", { name: "Versions" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teacher/lessons/7",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ title: "Plants", source_text: "Plants need water and sunlight." }),
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/teacher/lessons/7/generate", expect.anything());
  });

  it("explains when there is no content prepared for the photo", async () => {
    openDraft({
      "PATCH /api/teacher/lessons/7": [200, { ...PHOTO_DRAFT, title: "Plants" }],
      "POST /api/teacher/lessons/7/generate": [
        409,
        {
          detail:
            "Content for photos is prepared ahead of time for the demo, and there is none for this photo yet.",
        },
      ],
    });

    await userEvent.type(await screen.findByLabelText("Lesson title"), "Plants");
    await userEvent.click(screen.getByRole("button", { name: "Make the content" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("prepared ahead of time");
    expect(screen.getByRole("button", { name: "Make the content" })).toBeEnabled();
  });

  it("has no accessibility problems", async () => {
    const { container } = openDraft();

    await screen.findByRole("heading", { name: "Check the text from your photo" });
    expect(await axeViolations(container)).toEqual([]);
  });
});
